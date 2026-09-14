/**
 * Coupon management (PRD §5.2).
 *
 * GET  → list with status/product/search filters.
 * POST → create a code. Percentage only, single-use globally, internal
 *        reason mandatory (§14).
 */

import { CouponProductType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { logAdminAction } from "@/lib/admin-audit";
import { buildCouponWhere, couponStatus } from "@/lib/admin-coupons";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { normalizeCouponCode } from "@/lib/coupons";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/coupons");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });
    const rows = await prisma.coupon.findMany({
      where: buildCouponWhere(searchParams),
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
      select: {
        id: true,
        code: true,
        discountPercent: true,
        productType: true,
        active: true,
        expiresAt: true,
        reason: true,
        redeemedAt: true,
        createdAt: true,
        createdBy: { select: { fullName: true, email: true } },
        redeemedByEmployer: { select: { companyName: true, userId: true } },
      },
    });

    const page = buildPageResult(rows, pagination);
    const now = new Date();

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      coupons: page.items.map((c) => ({
        id: c.id,
        code: c.code,
        discountPercent: c.discountPercent,
        productType: c.productType,
        expiresAt: c.expiresAt,
        reason: c.reason,
        createdAt: c.createdAt,
        createdByName: c.createdBy.fullName || c.createdBy.email,
        redeemedAt: c.redeemedAt,
        redeemedByCompany: c.redeemedByEmployer?.companyName ?? null,
        redeemedByUserId: c.redeemedByEmployer?.userId ?? null,
        status: couponStatus(c, now),
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

const createSchema = z.object({
  // Letters, digits, dash and underscore only: coupon codes get typed by
  // hand and read aloud, and spaces or punctuation invite mismatches.
  code: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, dashes and underscores only."),
  discountPercent: z.number().int().min(1).max(100),
  productType: z.enum([
    CouponProductType.ONE_TIME,
    CouponProductType.SUBSCRIPTION,
    CouponProductType.BOTH,
  ]),
  expiresAt: z.string().datetime().nullable().optional(),
  reason: z.string().trim().min(1).max(1000),
});

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/coupons");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const body = await parseBody(request, createSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  const code = normalizeCouponCode(data.code);

  try {
    const existing = await prisma.coupon.findUnique({ where: { code }, select: { id: true } });
    if (existing) {
      return NextResponse.json({ error: "That coupon code already exists." }, { status: 409 });
    }

    const coupon = await prisma.coupon.create({
      data: {
        code,
        discountPercent: data.discountPercent,
        productType: data.productType,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        reason: data.reason,
        createdById: auth.user.id,
      },
      select: { id: true, code: true },
    });

    void logAdminAction({
      adminId: auth.user.id,
      action: "COUPON_CREATED",
      targetType: "COUPON",
      targetId: coupon.id,
      targetLabel: coupon.code,
      reason: data.reason,
      afterValue: {
        code: coupon.code,
        discountPercent: data.discountPercent,
        productType: data.productType,
        expiresAt: data.expiresAt ?? null,
      },
    });

    return NextResponse.json({ ok: true, id: coupon.id, code: coupon.code }, { status: 201 });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
