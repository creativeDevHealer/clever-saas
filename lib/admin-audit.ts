import type { Prisma } from "@prisma/client";

import { prisma } from "./prisma";

export type AdminAuditTargetType = "USER" | "JOB";

/**
 * Phase-1 audit trail (admin panel PRD §6.3): record admin user, action,
 * target and timestamp for every admin mutation. Best-effort — a failed
 * audit write must never fail the action itself, so callers can
 * fire-and-forget.
 */
export async function logAdminAction(input: {
  adminId: string;
  action: string;
  targetType: AdminAuditTargetType;
  targetId: string;
  targetLabel?: string | null;
  metadata?: Prisma.InputJsonValue;
}): Promise<void> {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: input.adminId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        targetLabel: input.targetLabel ?? null,
        metadata: input.metadata,
      },
    });
  } catch (err) {
    console.error("[admin-audit] failed to record action", input.action, err);
  }
}
