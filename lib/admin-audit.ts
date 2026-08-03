import type { Prisma } from "@prisma/client";

import type { AdminAuditAction, AdminAuditTargetType } from "./admin-audit-constants";
import { prisma } from "./prisma";

// The vocabulary itself lives in a Prisma-free module so client components
// can import it without pulling the Prisma client into the browser bundle.
export {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGET_TYPES,
  type AdminAuditAction,
  type AdminAuditTargetType,
} from "./admin-audit-constants";

export type LogAdminActionInput = {
  adminId: string;
  action: AdminAuditAction | (string & {});
  targetType: AdminAuditTargetType;
  targetId: string;
  targetLabel?: string | null;
  /**
   * Internal reason / notes. PRD §14 requires this on every financial or
   * sensitive action — the routes that perform those validate it as a
   * non-empty string before calling here.
   */
  reason?: string | null;
  /** State before the change, for the fields that changed. */
  beforeValue?: Prisma.InputJsonValue | null;
  /** State after the change, for the fields that changed. */
  afterValue?: Prisma.InputJsonValue | null;
  /** Optional pointer to a second record (e.g. the PaymentOrder a coupon was redeemed against). */
  relatedType?: AdminAuditTargetType | (string & {}) | null;
  relatedId?: string | null;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Record an admin action (PRD §11). Best-effort — a failed audit write
 * must never fail the action itself, so callers can fire-and-forget.
 *
 * Note the deliberate asymmetry: this swallows errors, which is right for
 * a trailing log but wrong if you need a guaranteed record. The one place
 * that needs a guarantee is coupon redemption, which writes its own
 * `CouponRedemption` row inside the payment transaction and uses this only
 * for the human-readable trail.
 */
export async function logAdminAction(input: LogAdminActionInput): Promise<void> {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: input.adminId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        targetLabel: input.targetLabel ?? null,
        reason: input.reason ?? null,
        beforeValue: input.beforeValue ?? undefined,
        afterValue: input.afterValue ?? undefined,
        relatedType: input.relatedType ?? null,
        relatedId: input.relatedId ?? null,
        metadata: input.metadata,
      },
    });
  } catch (err) {
    console.error("[admin-audit] failed to record action", input.action, err);
  }
}

/**
 * Translate audit-page query params into a Prisma filter (PRD §11.3).
 * Lives here rather than in the route so the list endpoint and the CSV
 * export endpoint cannot drift apart — an export that silently ignored a
 * filter would be worse than no export.
 */
export function buildAuditWhere(searchParams: URLSearchParams): Prisma.AdminAuditLogWhereInput {
  const and: Prisma.AdminAuditLogWhereInput[] = [];

  const adminId = searchParams.get("adminId")?.trim();
  if (adminId) and.push({ adminId });

  const action = searchParams.get("action")?.trim();
  if (action) and.push({ action });

  const targetType = searchParams.get("targetType")?.trim();
  if (targetType) and.push({ targetType });

  // Free-text matches either the target's snapshotted label or its raw id,
  // so pasting an id from another page finds its history.
  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { targetLabel: { contains: q, mode: "insensitive" } },
        { targetId: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  if (from || to) {
    and.push({ createdAt: { gte: from, lte: to } });
  }

  return and.length > 0 ? { AND: and } : {};
}

function parseDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * Reduce a before/after pair to only the keys that actually changed, so
 * the audit row stores a diff rather than two full record snapshots.
 * Returns null when nothing changed.
 */
export function diffRecords<T extends Record<string, unknown>>(
  before: T,
  after: Partial<T>,
): { before: Prisma.InputJsonObject; after: Prisma.InputJsonObject } | null {
  const changedBefore: Record<string, Prisma.InputJsonValue | null> = {};
  const changedAfter: Record<string, Prisma.InputJsonValue | null> = {};

  for (const key of Object.keys(after)) {
    const prev = before[key];
    const next = after[key];
    // JSON comparison keeps Date/array/object handling consistent with how
    // the values are stored in the Json columns.
    if (JSON.stringify(prev ?? null) !== JSON.stringify(next ?? null)) {
      changedBefore[key] = toJsonValue(prev);
      changedAfter[key] = toJsonValue(next);
    }
  }

  return Object.keys(changedAfter).length > 0
    ? { before: changedBefore, after: changedAfter }
    : null;
}

/**
 * Coerce an arbitrary field value into something the Json columns accept.
 * Dates matter here: Prisma rejects a raw Date as InputJsonValue, and an
 * audit entry that lost its timestamps would be useless.
 */
function toJsonValue(value: unknown): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
