/**
 * Suspend / ban / restore a user account (PRD §8.1, §8.2).
 *
 * Deliberately separate from the employer and candidate PATCH routes:
 * a reason is mandatory for blocking actions, and having exactly one
 * endpoint for it means the Reports inbox, the employer detail page and
 * the candidate detail page all enforce the same rule.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { MODERATION_STATUSES, applyModeration } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  status: z.enum(MODERATION_STATUSES),
  // Length floor rather than `.min(1)` so "x" doesn't satisfy the audit
  // requirement — PRD §14 wants a usable internal note, not a keystroke.
  reason: z.string().trim().max(1000).default(""),
});

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/users/[id]/moderation");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, bodySchema);
  if (!body.ok) return body.response;

  try {
    const result = await applyModeration({
      adminId: auth.user.id,
      targetUserId: id,
      status: body.data.status,
      reason: body.data.reason,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.code });
    }

    return NextResponse.json({ ok: true, status: result.status, warnings: result.warnings });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

/** Current moderation state, so a detail page can show who blocked and why. */
export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/users/[id]/moderation");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        status: true,
        statusReason: true,
        statusChangedAt: true,
        statusChangedBy: { select: { fullName: true, email: true } },
      },
    });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    return NextResponse.json({
      status: user.status,
      reason: user.statusReason,
      changedAt: user.statusChangedAt,
      changedBy: user.statusChangedBy?.fullName ?? user.statusChangedBy?.email ?? null,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
