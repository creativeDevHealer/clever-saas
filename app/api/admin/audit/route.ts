/**
 * Admin audit trail list (PRD §11). Read-only — audit rows are written by
 * the actions themselves and are never editable or deletable from the UI.
 *
 * Query params: adminId, action, targetType, q, from, to, page, pageSize.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { buildAuditWhere } from "@/lib/admin-audit";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/audit");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const where = buildAuditWhere(searchParams);
    const pagination = parsePagination(searchParams, { defaultPageSize: 50, maxPageSize: 200 });

    const rows = await prisma.adminAuditLog.findMany({
      where,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        targetLabel: true,
        reason: true,
        beforeValue: true,
        afterValue: true,
        relatedType: true,
        relatedId: true,
        metadata: true,
        createdAt: true,
        admin: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    });

    const page = buildPageResult(rows, pagination);

    // The admin dropdown only needs building once per filter session, and
    // the dev Postgres pooler is unhappy with concurrent query bursts —
    // so this runs sequentially, and only for the first page.
    const admins =
      page.page === 1
        ? await prisma.user.findMany({
            where: { role: UserRole.ADMIN },
            select: { id: true, fullName: true, email: true },
            orderBy: { fullName: "asc" },
          })
        : undefined;

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      entries: page.items.map((row) => ({
        id: row.id,
        action: row.action,
        targetType: row.targetType,
        targetId: row.targetId,
        targetLabel: row.targetLabel,
        reason: row.reason,
        beforeValue: row.beforeValue,
        afterValue: row.afterValue,
        relatedType: row.relatedType,
        relatedId: row.relatedId,
        metadata: row.metadata,
        createdAt: row.createdAt,
        adminId: row.admin.id,
        adminName: row.admin.fullName,
        adminEmail: row.admin.email,
      })),
      ...(admins ? { admins } : {}),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
