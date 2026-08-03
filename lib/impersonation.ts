import { randomBytes } from "node:crypto";

import { cookies } from "next/headers";

import { logAdminAction } from "./admin-audit";
import {
  IMPERSONATION_COOKIE as COOKIE_NAME,
  IMPERSONATION_MAX_SESSION_MS as MAX_SESSION_MS,
} from "./impersonation-constants";
import { prisma } from "./prisma";
import type { UserRole } from "./user-role";

/**
 * View-as-user / impersonation (PRD §12).
 *
 * Design, in the order the rules matter:
 *
 *  1. **Read-only.** Writes are refused for the entire session, enforced
 *     in proxy.ts by rejecting non-GET requests while the cookie is
 *     present. PRD §12.1 asks for read-only in the first version, and
 *     blocking at the edge means no individual route can forget.
 *  2. **Possession of the cookie grants nothing.** The token is looked up
 *     here and cross-checked against the *real* signed-in user, who must
 *     still be an admin. A stolen or forged cookie without an admin
 *     Supabase session resolves to nothing.
 *  3. **Every entry is logged with a reason**, and ending the session
 *     stamps `endedAt` so the audit trail shows duration.
 */

// The cookie name lives in an edge-safe module so proxy.ts can read it
// without importing Prisma. Re-exported here so server code has one import.
export { IMPERSONATION_COOKIE } from "./impersonation-constants";

export type ActiveImpersonation = {
  sessionId: string;
  adminId: string;
  adminName: string;
  targetUserId: string;
  reason: string;
  startedAt: Date;
};

/**
 * Resolve the impersonation session for the current request, if any.
 *
 * `realUserId` is the genuinely authenticated user. The session only
 * resolves when it belongs to them, so an admin cannot inherit another
 * admin's impersonation cookie.
 */
export async function resolveImpersonation(
  realUserId: string,
  realUserRole: UserRole | null,
): Promise<ActiveImpersonation | null> {
  if (realUserRole !== "ADMIN") return null;

  let token: string | undefined;
  try {
    token = (await cookies()).get(COOKIE_NAME)?.value;
  } catch {
    // `cookies()` throws outside a request scope (e.g. during a cron).
    return null;
  }
  if (!token) return null;

  try {
    const session = await prisma.impersonationSession.findUnique({
      where: { token },
      select: {
        id: true,
        adminId: true,
        targetUserId: true,
        reason: true,
        startedAt: true,
        endedAt: true,
        admin: { select: { fullName: true, email: true } },
      },
    });

    if (!session) return null;
    if (session.endedAt) return null;
    if (session.adminId !== realUserId) return null;
    if (Date.now() - session.startedAt.getTime() > MAX_SESSION_MS) return null;

    return {
      sessionId: session.id,
      adminId: session.adminId,
      adminName: session.admin.fullName || session.admin.email,
      targetUserId: session.targetUserId,
      reason: session.reason,
      startedAt: session.startedAt,
    };
  } catch (err) {
    // Failing closed is right here: an unresolvable session means the
    // admin simply stays themselves.
    console.error("[impersonation] failed to resolve session", err);
    return null;
  }
}

export type StartResult =
  | { ok: true; token: string; targetName: string }
  | { ok: false; code: 400 | 404; error: string };

export async function startImpersonation(input: {
  adminId: string;
  targetUserId: string;
  reason: string;
}): Promise<StartResult> {
  const reason = input.reason.trim();
  if (!reason) {
    return { ok: false, code: 400, error: "A reason is required to view as a user." };
  }

  const target = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: { id: true, fullName: true, email: true, role: true },
  });
  if (!target) return { ok: false, code: 404, error: "User not found." };

  // Impersonating another admin would let one admin act with another's
  // authority, which the audit trail could not meaningfully untangle.
  if (target.role === "ADMIN") {
    return { ok: false, code: 400, error: "Admin accounts cannot be viewed as." };
  }

  // Close any session this admin left open, so there is never more than
  // one live session per admin to reason about.
  await prisma.impersonationSession.updateMany({
    where: { adminId: input.adminId, endedAt: null },
    data: { endedAt: new Date() },
  });

  const token = randomBytes(32).toString("hex");
  const session = await prisma.impersonationSession.create({
    data: {
      adminId: input.adminId,
      targetUserId: target.id,
      reason,
      token,
    },
    select: { id: true, startedAt: true },
  });

  void logAdminAction({
    adminId: input.adminId,
    action: "IMPERSONATION_STARTED",
    targetType: target.role === "EMPLOYER" ? "EMPLOYER" : "CANDIDATE",
    targetId: target.id,
    targetLabel: target.fullName || target.email,
    reason,
    afterValue: { startedAt: session.startedAt.toISOString(), sessionId: session.id },
  });

  return { ok: true, token, targetName: target.fullName || target.email };
}

export async function endImpersonation(token: string): Promise<void> {
  const session = await prisma.impersonationSession.findUnique({
    where: { token },
    select: {
      id: true,
      adminId: true,
      endedAt: true,
      startedAt: true,
      reason: true,
      targetUser: { select: { id: true, fullName: true, email: true, role: true } },
    },
  });
  if (!session || session.endedAt) return;

  const endedAt = new Date();
  await prisma.impersonationSession.update({
    where: { id: session.id },
    data: { endedAt },
  });

  void logAdminAction({
    adminId: session.adminId,
    action: "IMPERSONATION_ENDED",
    targetType: session.targetUser.role === "EMPLOYER" ? "EMPLOYER" : "CANDIDATE",
    targetId: session.targetUser.id,
    targetLabel: session.targetUser.fullName || session.targetUser.email,
    reason: session.reason,
    beforeValue: { startedAt: session.startedAt.toISOString() },
    afterValue: {
      endedAt: endedAt.toISOString(),
      durationSeconds: Math.round((endedAt.getTime() - session.startedAt.getTime()) / 1000),
    },
  });
}
