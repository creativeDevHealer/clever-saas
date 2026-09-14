/**
 * Report detail + triage (PRD §8.1).
 *
 * GET   → the report, its reporter, its target, and deep links to both.
 * PATCH → change status and/or edit internal notes.
 *
 * Suspending or banning the reported account is a separate call to
 * /api/admin/users/[id]/moderation, so the "reason required" rule lives
 * in exactly one place.
 */

import { ReportStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { logAdminAction } from "@/lib/admin-audit";
import {
  REPORT_LIST_SELECT,
  REPORT_STATUS_VALUES,
  reportTargetHref,
  reportTargetLabel,
  reportTargetUserId,
} from "@/lib/admin-reports";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/reports/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;

  try {
    const row = await prisma.report.findUnique({
      where: { id },
      select: { ...REPORT_LIST_SELECT, internalNotes: true },
    });
    if (!row) return NextResponse.json({ error: "Report not found" }, { status: 404 });

    const targetUserId = reportTargetUserId(row);

    // Current moderation state of the reported account, so the page can
    // show "already suspended" rather than offering the action twice.
    const targetUser = targetUserId
      ? await prisma.user.findUnique({
          where: { id: targetUserId },
          select: { id: true, status: true, statusReason: true },
        })
      : null;

    return NextResponse.json({
      report: {
        id: row.id,
        status: row.status,
        reason: row.reason,
        details: row.details,
        internalNotes: row.internalNotes,
        createdAt: row.createdAt,
        handledAt: row.handledAt,
        handledBy: row.handledBy?.fullName ?? row.handledBy?.email ?? null,
        reporterId: row.reporter.id,
        reporterName: row.reporter.fullName || row.reporter.email,
        reporterEmail: row.reporter.email,
        reporterType: row.reporter.role,
        reporterHref:
          row.reporter.role === UserRole.EMPLOYER
            ? `/dashboard/admin/employers/${row.reporter.id}`
            : row.reporter.role === UserRole.CANDIDATE
              ? `/dashboard/admin/candidates/${row.reporter.id}`
              : null,
        targetType: row.targetType,
        targetLabel: reportTargetLabel(row),
        targetHref: reportTargetHref(row),
        targetUserId: targetUser?.id ?? null,
        targetUserStatus: targetUser?.status ?? null,
        targetUserStatusReason: targetUser?.statusReason ?? null,
      },
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

const patchSchema = z
  .object({
    status: z.enum(REPORT_STATUS_VALUES).optional(),
    internalNotes: z.string().trim().max(4000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "No changes provided" });

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/reports/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const existing = await prisma.report.findUnique({
      where: { id },
      select: { id: true, status: true, internalNotes: true, targetType: true },
    });
    if (!existing) return NextResponse.json({ error: "Report not found" }, { status: 404 });

    const statusChanged = data.status !== undefined && data.status !== existing.status;
    // A report leaving the NEW/IN_REVIEW queue is "handled" — stamp who
    // closed it and when, and clear that stamp if it's reopened.
    const closing =
      data.status === ReportStatus.RESOLVED || data.status === ReportStatus.DISMISSED;

    await prisma.report.update({
      where: { id },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.internalNotes !== undefined ? { internalNotes: data.internalNotes } : {}),
        ...(statusChanged
          ? closing
            ? { handledAt: new Date(), handledById: auth.user.id }
            : { handledAt: null, handledById: null }
          : {}),
      },
    });

    if (statusChanged) {
      void logAdminAction({
        adminId: auth.user.id,
        action: "REPORT_STATUS_CHANGE",
        targetType: "REPORT",
        targetId: id,
        targetLabel: `${existing.targetType} report`,
        reason: data.internalNotes ?? null,
        beforeValue: { status: existing.status },
        afterValue: { status: data.status },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
