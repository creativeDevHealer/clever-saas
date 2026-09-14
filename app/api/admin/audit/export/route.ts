/**
 * CSV export of the audit trail (PRD §13). Honours exactly the same
 * filters as the list endpoint — both build their `where` from
 * `buildAuditWhere`, so a filtered view and its export can never disagree.
 */

import { UserRole } from "@prisma/client";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { buildAuditWhere } from "@/lib/admin-audit";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { CSV_EXPORT_MAX_ROWS, csvResponse, toCsv, type CsvColumn } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Row = {
  createdAt: Date;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string | null;
  reason: string | null;
  beforeValue: unknown;
  afterValue: unknown;
  admin: { fullName: string; email: string };
};

const COLUMNS: CsvColumn<Row>[] = [
  { header: "Date", value: (r) => r.createdAt },
  { header: "Admin", value: (r) => r.admin.fullName },
  { header: "Admin email", value: (r) => r.admin.email },
  { header: "Action", value: (r) => r.action },
  { header: "Target type", value: (r) => r.targetType },
  { header: "Target", value: (r) => r.targetLabel ?? r.targetId },
  { header: "Target ID", value: (r) => r.targetId },
  { header: "Before", value: (r) => (r.beforeValue ? JSON.stringify(r.beforeValue) : "") },
  { header: "After", value: (r) => (r.afterValue ? JSON.stringify(r.afterValue) : "") },
  { header: "Reason", value: (r) => r.reason },
];

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/audit/export");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const rows = await prisma.adminAuditLog.findMany({
      where: buildAuditWhere(searchParams),
      select: {
        createdAt: true,
        action: true,
        targetType: true,
        targetId: true,
        targetLabel: true,
        reason: true,
        beforeValue: true,
        afterValue: true,
        admin: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: CSV_EXPORT_MAX_ROWS,
    });

    return csvResponse("clever-audit-log", toCsv(rows as Row[], COLUMNS));
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
