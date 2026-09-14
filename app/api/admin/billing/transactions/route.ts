/**
 * Transactions list (PRD §7.1) — every payment order with its discount
 * trail and invoice reference.
 */

import { PaymentOrderStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import {
  TRANSACTION_SELECT,
  buildTransactionWhere,
  paymentStatusLabel,
} from "@/lib/admin-billing";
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
  const context = createApiRequestContext(request, "/api/admin/billing/transactions");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const where = buildTransactionWhere(searchParams);
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.paymentOrder.findMany({
      where,
      select: TRANSACTION_SELECT,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    });

    const page = buildPageResult(rows, pagination);

    // Revenue total for the current filter — the number an admin actually
    // wants when they narrow to a date range. Only paid orders count.
    const totals =
      page.page === 1
        ? await prisma.paymentOrder.aggregate({
            where: { AND: [where, { status: PaymentOrderStatus.COMPLETED }] },
            _sum: { amountAgorot: true },
            _count: { _all: true },
          })
        : undefined;

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      ...(totals
        ? {
            totals: {
              paidCount: totals._count._all,
              paidAmountIls: agorotToIls(totals._sum.amountAgorot ?? 0),
            },
          }
        : {}),
      transactions: page.items.map((t) => ({
        id: t.id,
        employerName: t.employer.companyName,
        employerUserId: t.employer.userId,
        orderType: t.orderType,
        packageCode: t.packageCode,
        status: t.status,
        statusLabel: paymentStatusLabel(t.status),
        // `amountAgorot` is always what was charged; the original is only
        // present when a discount applied.
        originalPriceIls: agorotToIls(t.originalAmountAgorot ?? t.amountAgorot),
        discountPercent: t.discountPercent,
        couponCode: t.couponCode,
        finalPriceIls: agorotToIls(t.amountAgorot),
        currency: t.currency,
        createdAt: t.createdAt,
        completedAt: t.completedAt,
        invoiceNumber: t.invoice?.number ?? null,
        invoiceUrl: t.invoice?.downloadUrl ?? null,
        providerIndex: t.providerIndex,
        customDealId: t.customDeal?.id ?? null,
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
