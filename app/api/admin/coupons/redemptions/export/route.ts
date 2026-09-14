/** CSV export of the coupon usage log (PRD §13). */

import { UserRole } from "@prisma/client";

import { buildRedemptionWhere } from "@/lib/admin-coupons";
import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { agorotToIls } from "@/lib/billing-packages";
import { CSV_EXPORT_MAX_ROWS, csvResponse, toCsv, type CsvColumn } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Row = {
  couponCode: string;
  packageCode: string;
  originalAmountAgorot: number;
  discountPercent: number;
  finalAmountAgorot: number;
  isSubscription: boolean;
  createdAt: Date;
  employer: { companyName: string | null };
};

const COLUMNS: CsvColumn<Row>[] = [
  { header: "Redeemed at", value: (r) => r.createdAt },
  { header: "Coupon code", value: (r) => r.couponCode },
  { header: "Employer", value: (r) => r.employer.companyName },
  { header: "Product", value: (r) => r.packageCode },
  { header: "Purchase type", value: (r) => (r.isSubscription ? "Subscription" : "One-time") },
  { header: "Original price (ILS)", value: (r) => agorotToIls(r.originalAmountAgorot) },
  { header: "Discount %", value: (r) => r.discountPercent },
  { header: "Final price (ILS)", value: (r) => agorotToIls(r.finalAmountAgorot) },
];

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/coupons/redemptions/export");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const rows = await prisma.couponRedemption.findMany({
      where: buildRedemptionWhere(searchParams),
      orderBy: { createdAt: "desc" },
      take: CSV_EXPORT_MAX_ROWS,
      select: {
        couponCode: true,
        packageCode: true,
        originalAmountAgorot: true,
        discountPercent: true,
        finalAmountAgorot: true,
        isSubscription: true,
        createdAt: true,
        employer: { select: { companyName: true } },
      },
    });

    return csvResponse("clever-coupon-usage", toCsv(rows, COLUMNS));
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
