/**
 * Retire a coupon before anyone redeems it (PRD §5.2).
 *
 * Only deactivation is offered. Editing a code's percentage or product
 * scope after it has been handed to an employer would change the deal
 * under them, and a redeemed coupon is immutable by definition — so the
 * one supported change is switching `active` off.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { logAdminAction } from "@/lib/admin-audit";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  active: z.boolean(),
  reason: z.string().trim().min(1).max(1000),
});

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/coupons/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;

  try {
    const coupon = await prisma.coupon.findUnique({
      where: { id },
      select: { id: true, code: true, active: true, redeemedAt: true },
    });
    if (!coupon) return NextResponse.json({ error: "Coupon not found" }, { status: 404 });

    if (coupon.redeemedAt) {
      return NextResponse.json(
        { error: "This coupon has already been redeemed and cannot be changed." },
        { status: 400 },
      );
    }
    if (coupon.active === body.data.active) {
      return NextResponse.json({ ok: true });
    }

    await prisma.coupon.update({
      where: { id },
      data: { active: body.data.active },
    });

    void logAdminAction({
      adminId: auth.user.id,
      action: body.data.active ? "COUPON_UPDATED" : "COUPON_DEACTIVATED",
      targetType: "COUPON",
      targetId: coupon.id,
      targetLabel: coupon.code,
      reason: body.data.reason,
      beforeValue: { active: coupon.active },
      afterValue: { active: body.data.active },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
