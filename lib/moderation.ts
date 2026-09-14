import { JobStatus, UserRole, UserStatus } from "@prisma/client";

import { applyEmployerBillingAction } from "./account-billing";
import type { AdminAuditTargetType } from "./admin-audit-constants";
import { logAdminAction } from "./admin-audit";
import { invalidateSessionCache } from "./auth";
import { prisma } from "./prisma";

/**
 * Account moderation (PRD §8.2).
 *
 *   SUSPENDED — temporary. The user is refused everywhere, their jobs and
 *               profile are hidden from other users (lib/account-visibility.ts)
 *               and Stripe billing is paused. A restore brings all of it back.
 *   BANNED    — permanent. Everything a suspension does, plus live jobs are
 *               closed, recurring billing is cancelled and signup with the
 *               same phone is refused. A restore re-opens access only; closed
 *               jobs and cancelled subscriptions stay that way.
 *   ACTIVE / INACTIVE — restore paths.
 *
 * DELETED is not a moderation state — see lib/account-deletion.ts.
 *
 * Everything funnels through here rather than through the employer/
 * candidate PATCH routes, because PRD §8.2 requires a reason for every
 * suspension and ban — routing it through one function is what makes that
 * requirement impossible to bypass from a different screen.
 */

export const MODERATION_STATUSES = [
  UserStatus.ACTIVE,
  UserStatus.INACTIVE,
  UserStatus.SUSPENDED,
  UserStatus.BANNED,
] as const;

export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

/** Statuses that block the account and therefore demand a reason. */
const BLOCKING_STATUSES: ModerationStatus[] = [UserStatus.SUSPENDED, UserStatus.BANNED];

export function isBlockingStatus(status: ModerationStatus): boolean {
  return BLOCKING_STATUSES.includes(status);
}

type ModerationResult =
  | {
      ok: true;
      status: ModerationStatus;
      previousStatus: UserStatus;
      label: string;
      /** Billing steps that could not be completed, for the admin to follow up. */
      warnings: string[];
    }
  | { ok: false; code: 400 | 404; error: string };

export async function applyModeration(input: {
  adminId: string;
  targetUserId: string;
  status: ModerationStatus;
  reason: string;
}): Promise<ModerationResult> {
  const reason = input.reason.trim();
  if (isBlockingStatus(input.status) && reason.length === 0) {
    return { ok: false, code: 400, error: "A reason is required to suspend or ban an account." };
  }

  const user = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: {
      id: true,
      role: true,
      status: true,
      fullName: true,
      email: true,
      authUserId: true,
      employer: { select: { id: true, companyName: true } },
    },
  });

  if (!user) return { ok: false, code: 404, error: "User not found" };

  // Refuse to moderate an admin from the panel. Removing your colleague's
  // access (or your own) should be a deliberate database operation, not a
  // two-click action sitting next to the report queue.
  if (user.role === UserRole.ADMIN) {
    return { ok: false, code: 400, error: "Admin accounts cannot be moderated from the panel." };
  }

  if (user.status === UserStatus.DELETED) {
    return { ok: false, code: 400, error: "This account has been deleted and can no longer be changed." };
  }

  if (user.status === input.status) {
    return { ok: false, code: 400, error: `Account is already ${input.status}.` };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      status: input.status,
      statusReason: reason || null,
      statusChangedAt: new Date(),
      statusChangedById: input.adminId,
    },
  });

  // Make the block bite immediately rather than after the 30s session cache.
  if (user.authUserId) invalidateSessionCache(user.authUserId);

  // Hiding jobs and profiles needs nothing here — the visibility filters
  // read the status just written. Only employers carry jobs and billing.
  const warnings: string[] = [];
  let jobsClosed = 0;
  const employerId = user.employer?.id;
  if (employerId) {
    if (input.status === UserStatus.BANNED) {
      const closed = await prisma.jobPosting.updateMany({
        where: { employerId, status: JobStatus.LIVE },
        data: { status: JobStatus.CLOSED },
      });
      jobsClosed = closed.count;
      warnings.push(...(await applyEmployerBillingAction(employerId, "cancel")).warnings);
    } else if (input.status === UserStatus.SUSPENDED && user.status !== UserStatus.BANNED) {
      warnings.push(...(await applyEmployerBillingAction(employerId, "pause")).warnings);
    } else if (!isBlockingStatus(input.status) && user.status === UserStatus.SUSPENDED) {
      // A restore from a ban has nothing to resume: it was cancelled.
      warnings.push(...(await applyEmployerBillingAction(employerId, "resume")).warnings);
    }
  }

  const label = user.employer?.companyName ?? user.fullName ?? user.email;
  const targetType: AdminAuditTargetType =
    user.role === UserRole.EMPLOYER
      ? "EMPLOYER"
      : user.role === UserRole.CANDIDATE
        ? "CANDIDATE"
        : "USER";

  const action =
    input.status === UserStatus.SUSPENDED
      ? "USER_SUSPENDED"
      : input.status === UserStatus.BANNED
        ? "USER_BANNED"
        : "USER_RESTORED";

  void logAdminAction({
    adminId: input.adminId,
    action,
    targetType,
    targetId: user.id,
    targetLabel: label,
    reason: reason || null,
    beforeValue: { status: user.status },
    afterValue: { status: input.status, ...(jobsClosed ? { jobsClosed } : {}) },
    ...(warnings.length ? { metadata: { warnings } } : {}),
  });

  return { ok: true, status: input.status, previousStatus: user.status, label, warnings };
}
