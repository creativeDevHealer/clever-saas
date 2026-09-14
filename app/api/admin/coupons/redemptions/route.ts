/**
 * Coupon usage log (PRD §5.3): every redemption with the employer, the
 * product, and the before/after price.
 *
 * Read-only. Rows are written inside the payment webhook's transaction, so
 * anything here corresponds to money that actually moved.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { buildRedemptionWhere } from "@/lib/admin-coupons";
import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { agorotToIls } from "@/lib/billing-packages";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/coupons/redemptions");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });
    const rows = await prisma.couponRedemption.findMany({
      where: buildRedemptionWhere(searchParams),
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
      select: {
        id: true,
        couponCode: true,
        packageCode: true,
        originalAmountAgorot: true,
        discountPercent: true,
        finalAmountAgorot: true,
        isSubscription: true,
        createdAt: true,
        employer: { select: { companyName: true, userId: true } },
      },
    });

    const page = buildPageResult(rows, pagination);

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      redemptions: page.items.map((r) => ({
        id: r.id,
        couponCode: r.couponCode,
        packageCode: r.packageCode,
        originalPriceIls: agorotToIls(r.originalAmountAgorot),
        discountPercent: r.discountPercent,
        finalPriceIls: agorotToIls(r.finalAmountAgorot),
        purchaseType: r.isSubscription ? "Subscription" : "One-time",
        createdAt: r.createdAt,
        employerName: r.employer.companyName,
        employerUserId: r.employer.userId,
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
