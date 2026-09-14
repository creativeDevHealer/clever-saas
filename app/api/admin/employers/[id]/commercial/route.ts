/**
 * Employer commercial actions (PRD §3) and the commercial summary that
 * drives the employer detail page's billing panel.
 *
 * GET  → balance, active discount, deals, grants, recent orders.
 * POST → one of: grantPostings | extendValidity | setDiscount |
 *        removeDiscount | setTags.
 *
 * Everything is keyed by User id, matching the rest of the admin
 * employer routes. A single POST with an `action` discriminator keeps
 * these five closely-related mutations in one auditable place rather than
 * scattered across five endpoints.
 */

import { JobStatus, EmployerTag, UserRole, UserStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { diffRecords, logAdminAction } from "@/lib/admin-audit";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import {
  extendJobValidity,
  grantFreePostings,
  removeEmployerDiscount,
  setEmployerDiscount,
} from "@/lib/employer-commercial";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/employers/[id]/commercial");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;

  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: id },
      select: {
        id: true,
        companyName: true,
        tags: true,
        internalNotes: true,
        subscription: {
          select: {
            active: true,
            expiresAt: true,
            tokensRemaining: true,
            postsTwoWeekOneTime: true,
            postsTwoWeekMonthly: true,
            postsFourWeekOneTime: true,
            postsFourWeekMonthly: true,
          },
        },
        adSubscription: {
          select: {
            packageCode: true,
            adsPerCycle: true,
            adDurationWeeks: true,
            priceAgorot: true,
            active: true,
            nextRenewalAt: true,
            lastChargedAt: true,
            lastFailedAt: true,
          },
        },
        discounts: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            discountPercent: true,
            startsAt: true,
            endsAt: true,
            active: true,
            reason: true,
            createdAt: true,
            createdBy: { select: { fullName: true, email: true } },
          },
        },
        customDeals: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            type: true,
            status: true,
            postings: true,
            durationWeeks: true,
            priceIls: true,
            expiresAt: true,
            createdAt: true,
          },
        },
        freePostingGrants: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            quantity: true,
            durationWeeks: true,
            reason: true,
            createdAt: true,
            createdBy: { select: { fullName: true, email: true } },
          },
        },
      },
    });

    if (!employer) {
      return NextResponse.json({ error: "Employer profile not found" }, { status: 404 });
    }

    // Sequential rather than Promise.all — see the pooler note in
    // lib/admin-metrics.ts.
    const orders = await prisma.paymentOrder.findMany({
      where: { employerId: employer.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        orderType: true,
        packageCode: true,
        status: true,
        amountAgorot: true,
        originalAmountAgorot: true,
        discountPercent: true,
        couponCode: true,
        createdAt: true,
        completedAt: true,
      },
    });

    // Live jobs are what an admin extends validity on (PRD §3.3); expired
    // ones are included because extending a lapsed job is the common case.
    const extendableJobs = await prisma.jobPosting.findMany({
      where: {
        employerId: employer.id,
        status: { in: [JobStatus.LIVE, JobStatus.EXPIRED] },
      },
      orderBy: { expiresAt: "asc" },
      select: { id: true, title: true, status: true, expiresAt: true, adDuration: true },
    });

    const sub = employer.subscription;
    return NextResponse.json({
      employerProfileId: employer.id,
      companyName: employer.companyName,
      tags: employer.tags,
      internalNotes: employer.internalNotes,
      balance: {
        tokensRemaining: sub?.tokensRemaining ?? 0,
        twoWeekOneTime: sub?.postsTwoWeekOneTime ?? 0,
        twoWeekMonthly: sub?.postsTwoWeekMonthly ?? 0,
        fourWeekOneTime: sub?.postsFourWeekOneTime ?? 0,
        fourWeekMonthly: sub?.postsFourWeekMonthly ?? 0,
      },
      databaseSubscription: sub
        ? { active: sub.active, expiresAt: sub.expiresAt }
        : null,
      adSubscription: employer.adSubscription,
      discounts: employer.discounts.map((d) => ({
        ...d,
        createdByName: d.createdBy.fullName || d.createdBy.email,
      })),
      customDeals: employer.customDeals,
      freePostingGrants: employer.freePostingGrants.map((g) => ({
        ...g,
        createdByName: g.createdBy.fullName || g.createdBy.email,
      })),
      orders,
      extendableJobs,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("grantPostings"),
    quantity: z.number().int().min(1).max(500),
    durationWeeks: z.union([z.literal(2), z.literal(4)]),
    reason: z.string().trim().min(1).max(1000),
  }),
  z.object({
    action: z.literal("extendValidity"),
    jobId: z.string().min(1),
    extendDays: z.number().int().min(1).max(365),
    reason: z.string().trim().min(1).max(1000),
  }),
  z.object({
    action: z.literal("setDiscount"),
    discountPercent: z.number().int().min(1).max(100),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    reason: z.string().trim().min(1).max(1000),
  }),
  z.object({
    action: z.literal("removeDiscount"),
    reason: z.string().trim().min(1).max(1000),
  }),
  z.object({
    action: z.literal("setTags"),
    tags: z.array(z.enum([EmployerTag.VIP, EmployerTag.PARTNER])).max(2),
    internalNotes: z.string().trim().max(4000).nullable().optional(),
  }),
]);

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/employers/[id]/commercial");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, bodySchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const target = await prisma.user.findUnique({ where: { id }, select: { status: true } });
    if (target?.status === UserStatus.DELETED) {
      return NextResponse.json({ error: "This account has been deleted." }, { status: 400 });
    }

    switch (data.action) {
      case "grantPostings": {
        const result = await grantFreePostings({
          adminId: auth.user.id,
          employerUserId: id,
          quantity: data.quantity,
          durationWeeks: data.durationWeeks,
          reason: data.reason,
        });
        if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.code });
        return NextResponse.json({ ok: true, grantId: result.grantId });
      }

      case "extendValidity": {
        // Confirm the job belongs to this employer before extending it —
        // the job id arrives from the client and must not be trusted to
        // point at the employer whose page the admin is on.
        const job = await prisma.jobPosting.findUnique({
          where: { id: data.jobId },
          select: { employer: { select: { userId: true } } },
        });
        if (!job || job.employer.userId !== id) {
          return NextResponse.json(
            { error: "That job does not belong to this employer." },
            { status: 400 },
          );
        }
        const result = await extendJobValidity({
          adminId: auth.user.id,
          jobId: data.jobId,
          extendDays: data.extendDays,
          reason: data.reason,
        });
        if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.code });
        return NextResponse.json({ ok: true, expiresAt: result.expiresAt });
      }

      case "setDiscount": {
        const result = await setEmployerDiscount({
          adminId: auth.user.id,
          employerUserId: id,
          discountPercent: data.discountPercent,
          startsAt: data.startsAt ? new Date(data.startsAt) : null,
          endsAt: data.endsAt ? new Date(data.endsAt) : null,
          reason: data.reason,
        });
        if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.code });
        return NextResponse.json({ ok: true, discountId: result.discountId });
      }

      case "removeDiscount": {
        const result = await removeEmployerDiscount({
          adminId: auth.user.id,
          employerUserId: id,
          reason: data.reason,
        });
        if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.code });
        return NextResponse.json({ ok: true });
      }

      case "setTags": {
        const employer = await prisma.employerProfile.findUnique({
          where: { userId: id },
          select: { id: true, companyName: true, tags: true, internalNotes: true },
        });
        if (!employer) {
          return NextResponse.json({ error: "Employer profile not found" }, { status: 404 });
        }

        await prisma.employerProfile.update({
          where: { id: employer.id },
          data: {
            tags: data.tags,
            ...(data.internalNotes !== undefined ? { internalNotes: data.internalNotes } : {}),
          },
        });

        const changes = diffRecords(
          { tags: employer.tags, internalNotes: employer.internalNotes },
          {
            tags: data.tags,
            ...(data.internalNotes !== undefined ? { internalNotes: data.internalNotes } : {}),
          },
        );
        if (changes) {
          void logAdminAction({
            adminId: auth.user.id,
            action: changes.after.tags ? "EMPLOYER_TAGS_CHANGED" : "EMPLOYER_NOTES_CHANGED",
            targetType: "EMPLOYER",
            targetId: id,
            targetLabel: employer.companyName,
            beforeValue: changes.before,
            afterValue: changes.after,
          });
        }

        return NextResponse.json({ ok: true });
      }
    }
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
