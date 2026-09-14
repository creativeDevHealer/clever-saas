/** CSV export of the transactions list (PRD §13). */

import { UserRole } from "@prisma/client";

import {
  TRANSACTION_SELECT,
  type TransactionRow,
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
import { CSV_EXPORT_MAX_ROWS, csvResponse, toCsv, type CsvColumn } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const COLUMNS: CsvColumn<TransactionRow>[] = [
  { header: "Created", value: (r) => r.createdAt },
  { header: "Paid at", value: (r) => r.completedAt },
  { header: "Employer", value: (r) => r.employer.companyName },
  { header: "Transaction type", value: (r) => r.orderType },
  { header: "Product", value: (r) => r.packageCode },
  { header: "Status", value: (r) => paymentStatusLabel(r.status) },
  {
    header: "Original price (ILS)",
    value: (r) => agorotToIls(r.originalAmountAgorot ?? r.amountAgorot),
  },
  { header: "Discount %", value: (r) => r.discountPercent },
  { header: "Coupon", value: (r) => r.couponCode },
  { header: "Final paid (ILS)", value: (r) => agorotToIls(r.amountAgorot) },
  { header: "Currency", value: (r) => r.currency },
  { header: "Invoice number", value: (r) => r.invoice?.number },
  { header: "Invoice URL", value: (r) => r.invoice?.downloadUrl },
  { header: "Provider reference", value: (r) => r.providerIndex },
];

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/billing/transactions/export");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const rows = await prisma.paymentOrder.findMany({
      where: buildTransactionWhere(searchParams),
      select: TRANSACTION_SELECT,
      orderBy: { createdAt: "desc" },
      take: CSV_EXPORT_MAX_ROWS,
    });

    return csvResponse("clever-transactions", toCsv(rows, COLUMNS));
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
