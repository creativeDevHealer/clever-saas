import { JobStatus, type Prisma } from "@prisma/client";

import { logAdminAction } from "./admin-audit";
import { bucketForPurchase } from "./post-credit-buckets";
import { clampPercent } from "./pricing";
import { prisma } from "./prisma";

/**
 * Employer commercial actions (PRD §3).
 *
 * Every function here performs a financially-significant change, so each
 * one demands a non-empty internal reason and writes an audit entry with
 * before/after values (PRD §14). They return a discriminated result rather
 * than throwing so route handlers can map failures onto status codes.
 */

export type CommercialResult<T = void> =
  | ({ ok: true } & (T extends void ? Record<string, never> : T))
  | { ok: false; code: 400 | 404; error: string };

/** Only two ad durations exist as products (PRD §3.2). */
export const AD_DURATIONS = [2, 4] as const;
export type AdDuration = (typeof AD_DURATIONS)[number];

export function isAdDuration(value: number): value is AdDuration {
  return value === 2 || value === 4;
}

/**
 * Grant free job postings (PRD §3.2).
 *
 * The credits are added to the employer's existing one-time bucket so the
 * publish flow spends them exactly like purchased credits — there is no
 * separate "free credit" concept to teach the rest of the app about. The
 * FreePostingGrant row is the ledger recording that they were a gift.
 */
export async function grantFreePostings(input: {
  adminId: string;
  employerUserId: string;
  quantity: number;
  durationWeeks: number;
  reason: string;
}): Promise<CommercialResult<{ grantId: string }>> {
  const reason = input.reason.trim();
  if (!reason) return { ok: false, code: 400, error: "A reason is required." };
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 500) {
    return { ok: false, code: 400, error: "Quantity must be between 1 and 500." };
  }
  if (!isAdDuration(input.durationWeeks)) {
    return { ok: false, code: 400, error: "Duration must be 2 weeks or 1 month." };
  }

  const employer = await prisma.employerProfile.findUnique({
    where: { userId: input.employerUserId },
    select: { id: true, companyName: true },
  });
  if (!employer) return { ok: false, code: 404, error: "Employer profile not found." };

  const bucketKey = bucketForPurchase("oneTime", input.durationWeeks);
  if (!bucketKey) return { ok: false, code: 400, error: "Unsupported duration." };

  const before = await prisma.employerSubscription.findUnique({
    where: { employerId: employer.id },
    select: { tokensRemaining: true, [bucketKey]: true } as Record<string, boolean>,
  });

  const grant = await prisma.$transaction(async (tx) => {
    await tx.employerSubscription.upsert({
      where: { employerId: employer.id },
      create: {
        employerId: employer.id,
        // Granting credits doesn't grant candidate-database access —
        // `active` gates that separately and must stay false here.
        active: false,
        planType: "BASIC",
        tokensRemaining: input.quantity,
        durationWeeks: input.durationWeeks,
        [bucketKey]: input.quantity,
      } as Prisma.EmployerSubscriptionUncheckedCreateInput,
      update: {
        tokensRemaining: { increment: input.quantity },
        [bucketKey]: { increment: input.quantity },
      } as Prisma.EmployerSubscriptionUncheckedUpdateInput,
    });

    return tx.freePostingGrant.create({
      data: {
        employerId: employer.id,
        quantity: input.quantity,
        durationWeeks: input.durationWeeks,
        reason,
        createdById: input.adminId,
      },
      select: { id: true },
    });
  });

  void logAdminAction({
    adminId: input.adminId,
    action: "FREE_POSTINGS_GRANTED",
    targetType: "EMPLOYER",
    targetId: input.employerUserId,
    targetLabel: employer.companyName,
    reason,
    beforeValue: {
      [bucketKey]: Number(before?.[bucketKey] ?? 0),
      tokensRemaining: Number(before?.tokensRemaining ?? 0),
    },
    afterValue: {
      [bucketKey]: Number(before?.[bucketKey] ?? 0) + input.quantity,
      tokensRemaining: Number(before?.tokensRemaining ?? 0) + input.quantity,
    },
    metadata: { quantity: input.quantity, durationWeeks: input.durationWeeks },
  });

  return { ok: true, grantId: grant.id };
}

/**
 * Extend a live job's validity (PRD §3.3).
 *
 * Extending from the *later* of now and the current expiry means an
 * already-expired job gets a full extension window rather than one that
 * has partly elapsed — an admin extending a lapsed job means to give the
 * employer that much more runtime, not to backdate it.
 */
export async function extendJobValidity(input: {
  adminId: string;
  jobId: string;
  extendDays: number;
  reason: string;
}): Promise<CommercialResult<{ expiresAt: Date }>> {
  const reason = input.reason.trim();
  if (!reason) return { ok: false, code: 400, error: "A reason is required." };
  if (!Number.isInteger(input.extendDays) || input.extendDays < 1 || input.extendDays > 365) {
    return { ok: false, code: 400, error: "Extension must be between 1 and 365 days." };
  }

  const job = await prisma.jobPosting.findUnique({
    where: { id: input.jobId },
    select: {
      id: true,
      title: true,
      status: true,
      expiresAt: true,
      employer: { select: { companyName: true, userId: true } },
    },
  });
  if (!job) return { ok: false, code: 404, error: "Job not found." };

  const now = new Date();
  const base = job.expiresAt && job.expiresAt > now ? job.expiresAt : now;
  const expiresAt = new Date(base.getTime() + input.extendDays * 24 * 60 * 60 * 1000);

  // An extension is meaningless while the job sits expired, so reopen it.
  // Any other status (DRAFT, PENDING_PAYMENT, CLOSED) is left alone —
  // those are not "expired", they're waiting on something else.
  const nextStatus = job.status === JobStatus.EXPIRED ? JobStatus.LIVE : job.status;

  await prisma.jobPosting.update({
    where: { id: job.id },
    data: { expiresAt, status: nextStatus },
  });

  void logAdminAction({
    adminId: input.adminId,
    action: "VALIDITY_EXTENDED",
    targetType: "JOB",
    targetId: job.id,
    targetLabel: job.title,
    reason,
    beforeValue: { expiresAt: job.expiresAt?.toISOString() ?? null, status: job.status },
    afterValue: { expiresAt: expiresAt.toISOString(), status: nextStatus },
    relatedType: "EMPLOYER",
    relatedId: job.employer.userId,
    metadata: { extendDays: input.extendDays },
  });

  return { ok: true, expiresAt };
}

/**
 * Set an employer's standing percentage discount (PRD §3.4).
 *
 * Any previously active discount is deactivated in the same transaction
 * rather than edited, so the registry in §7.5 keeps the full history of
 * who granted what and when.
 */
export async function setEmployerDiscount(input: {
  adminId: string;
  employerUserId: string;
  discountPercent: number;
  startsAt?: Date | null;
  endsAt?: Date | null;
  reason: string;
}): Promise<CommercialResult<{ discountId: string }>> {
  const reason = input.reason.trim();
  if (!reason) return { ok: false, code: 400, error: "A reason is required." };

  const percent = clampPercent(input.discountPercent);
  if (percent < 1 || percent > 100) {
    return { ok: false, code: 400, error: "Discount must be between 1% and 100%." };
  }
  if (input.startsAt && input.endsAt && input.endsAt <= input.startsAt) {
    return { ok: false, code: 400, error: "End date must be after the start date." };
  }

  const employer = await prisma.employerProfile.findUnique({
    where: { userId: input.employerUserId },
    select: { id: true, companyName: true },
  });
  if (!employer) return { ok: false, code: 404, error: "Employer profile not found." };

  const previous = await prisma.employerDiscount.findFirst({
    where: { employerId: employer.id, active: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, discountPercent: true },
  });

  const created = await prisma.$transaction(async (tx) => {
    await tx.employerDiscount.updateMany({
      where: { employerId: employer.id, active: true },
      data: { active: false },
    });
    return tx.employerDiscount.create({
      data: {
        employerId: employer.id,
        discountPercent: percent,
        startsAt: input.startsAt ?? new Date(),
        endsAt: input.endsAt ?? null,
        reason,
        createdById: input.adminId,
      },
      select: { id: true },
    });
  });

  void logAdminAction({
    adminId: input.adminId,
    action: previous ? "DISCOUNT_UPDATED" : "DISCOUNT_CREATED",
    targetType: "DISCOUNT",
    targetId: created.id,
    targetLabel: employer.companyName,
    reason,
    beforeValue: previous ? { discountPercent: previous.discountPercent } : null,
    afterValue: {
      discountPercent: percent,
      endsAt: input.endsAt?.toISOString() ?? null,
    },
    relatedType: "EMPLOYER",
    relatedId: input.employerUserId,
  });

  return { ok: true, discountId: created.id };
}

/** Remove an employer's standing discount (PRD §3.4 "can be removed"). */
export async function removeEmployerDiscount(input: {
  adminId: string;
  employerUserId: string;
  reason: string;
}): Promise<CommercialResult> {
  const reason = input.reason.trim();
  if (!reason) return { ok: false, code: 400, error: "A reason is required." };

  const employer = await prisma.employerProfile.findUnique({
    where: { userId: input.employerUserId },
    select: { id: true, companyName: true },
  });
  if (!employer) return { ok: false, code: 404, error: "Employer profile not found." };

  const current = await prisma.employerDiscount.findFirst({
    where: { employerId: employer.id, active: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, discountPercent: true },
  });
  if (!current) {
    return { ok: false, code: 400, error: "This employer has no active discount." };
  }

  await prisma.employerDiscount.update({
    where: { id: current.id },
    data: { active: false, endsAt: new Date() },
  });

  void logAdminAction({
    adminId: input.adminId,
    action: "DISCOUNT_REMOVED",
    targetType: "DISCOUNT",
    targetId: current.id,
    targetLabel: employer.companyName,
    reason,
    beforeValue: { discountPercent: current.discountPercent, active: true },
    afterValue: { active: false },
    relatedType: "EMPLOYER",
    relatedId: input.employerUserId,
  });

  return { ok: true } as CommercialResult;
}
