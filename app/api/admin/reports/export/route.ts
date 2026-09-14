/** CSV export of the Reports inbox, honouring the list's filters (PRD §13). */

import { UserRole } from "@prisma/client";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  REPORT_LIST_SELECT,
  type ReportListRow,
  buildReportWhere,
  reportTargetLabel,
} from "@/lib/admin-reports";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { CSV_EXPORT_MAX_ROWS, csvResponse, toCsv, type CsvColumn } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const COLUMNS: CsvColumn<ReportListRow>[] = [
  { header: "Reported at", value: (r) => r.createdAt },
  { header: "Status", value: (r) => r.status },
  { header: "Reporter", value: (r) => r.reporter.fullName || r.reporter.email },
  { header: "Reporter email", value: (r) => r.reporter.email },
  { header: "Reporter type", value: (r) => r.reporter.role },
  { header: "Target type", value: (r) => r.targetType },
  { header: "Target", value: (r) => reportTargetLabel(r) },
  { header: "Reason", value: (r) => r.reason },
  { header: "Note", value: (r) => r.details },
  { header: "Handled at", value: (r) => r.handledAt },
  { header: "Handled by", value: (r) => r.handledBy?.fullName ?? r.handledBy?.email ?? "" },
];

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/reports/export");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const rows = await prisma.report.findMany({
      where: buildReportWhere(searchParams),
      select: REPORT_LIST_SELECT,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: CSV_EXPORT_MAX_ROWS,
    });

    return csvResponse("clever-reports", toCsv(rows, COLUMNS));
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
