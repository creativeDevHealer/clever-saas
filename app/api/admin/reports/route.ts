/**
 * Reports inbox list (PRD §8). The Report table has existed since Phase 1
 * but was write-only; this is the first surface that reads it.
 *
 * Query params: status, targetType, reporterType, q, from, to, page, pageSize.
 */

import { ReportStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  REPORT_LIST_SELECT,
  buildReportWhere,
  reportTargetHref,
  reportTargetLabel,
} from "@/lib/admin-reports";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/reports");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const where = buildReportWhere(searchParams);
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.report.findMany({
      where,
      select: REPORT_LIST_SELECT,
      // Unhandled reports first, then newest — the queue should open on
      // what still needs a decision.
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: pagination.skip,
      take: pagination.take,
    });

    const page = buildPageResult(rows, pagination);

    // Badge count for the nav, so an admin sees a new report without
    // opening the page. Only computed for page 1.
    const newCount =
      page.page === 1
        ? await prisma.report.count({ where: { status: ReportStatus.NEW } })
        : undefined;

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      ...(newCount !== undefined ? { newCount } : {}),
      reports: page.items.map((row) => ({
        id: row.id,
        status: row.status,
        reason: row.reason,
        details: row.details,
        createdAt: row.createdAt,
        handledAt: row.handledAt,
        handledBy: row.handledBy?.fullName ?? row.handledBy?.email ?? null,
        reporterId: row.reporter.id,
        reporterName: row.reporter.fullName || row.reporter.email,
        reporterType: row.reporter.role,
        targetType: row.targetType,
        targetLabel: reportTargetLabel(row),
        targetHref: reportTargetHref(row),
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
