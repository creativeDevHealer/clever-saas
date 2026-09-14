/**
 * Permanent discounts registry (PRD §7.5) — every standing employer
 * discount, who created it and why.
 *
 * Includes deactivated rows by default: the registry's job is to answer
 * "who has ever been given a discount", and setting a new discount
 * deactivates rather than overwrites the old one.
 */

import { Prisma, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/billing/discounts");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status")?.trim();
  const q = searchParams.get("q")?.trim();

  try {
    const and: Prisma.EmployerDiscountWhereInput[] = [];
    if (status === "ACTIVE") and.push({ active: true });
    else if (status === "INACTIVE") and.push({ active: false });
    if (q) {
      and.push({
        OR: [
          { employer: { companyName: { contains: q, mode: "insensitive" } } },
          { reason: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.employerDiscount.findMany({
      where: and.length > 0 ? { AND: and } : {},
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
      select: {
        id: true,
        discountPercent: true,
        startsAt: true,
        endsAt: true,
        active: true,
        reason: true,
        createdAt: true,
        employer: { select: { companyName: true, userId: true } },
        createdBy: { select: { fullName: true, email: true } },
      },
    });

    const page = buildPageResult(rows, pagination);

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      discounts: page.items.map((d) => ({
        id: d.id,
        employerName: d.employer.companyName,
        employerUserId: d.employer.userId,
        discountPercent: d.discountPercent,
        startsAt: d.startsAt,
        endsAt: d.endsAt,
        active: d.active,
        reason: d.reason,
        createdAt: d.createdAt,
        createdByName: d.createdBy.fullName || d.createdBy.email,
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
