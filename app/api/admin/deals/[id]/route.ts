/**
 * Change a custom deal's status (PRD §6.3 — creation/edit/cancellation
 * must all be logged).
 *
 * Commercial terms are intentionally immutable once the deal exists: the
 * price is already minted as a Stripe Price and may have been quoted to
 * the employer, so "changing" a deal means cancelling it and creating a
 * replacement, which leaves an honest trail of both.
 */

import { CustomDealStatus, UserRole } from "@prisma/client";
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
  status: z.enum([
    CustomDealStatus.OFFERED,
    CustomDealStatus.ACTIVE,
    CustomDealStatus.CANCELLED,
    CustomDealStatus.EXPIRED,
  ]),
  reason: z.string().trim().min(1).max(1000),
});

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/deals/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;
  const { status, reason } = body.data;

  try {
    const deal = await prisma.customDeal.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        type: true,
        employer: { select: { companyName: true, userId: true } },
      },
    });
    if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    if (deal.status === status) return NextResponse.json({ ok: true });

    const now = new Date();
    await prisma.customDeal.update({
      where: { id },
      data: {
        status,
        ...(status === CustomDealStatus.ACTIVE ? { activatedAt: now, cancelledAt: null } : {}),
        ...(status === CustomDealStatus.CANCELLED ? { cancelledAt: now } : {}),
      },
    });

    void logAdminAction({
      adminId: auth.user.id,
      action:
        status === CustomDealStatus.CANCELLED ? "CUSTOM_DEAL_CANCELLED" : "CUSTOM_DEAL_UPDATED",
      targetType: "CUSTOM_DEAL",
      targetId: deal.id,
      targetLabel: deal.employer.companyName,
      reason,
      beforeValue: { status: deal.status },
      afterValue: { status },
      relatedType: "EMPLOYER",
      relatedId: deal.employer.userId,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
