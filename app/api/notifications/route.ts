import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const notificationsPatchSchema = z.object({
  notificationId: z.string().min(1).optional(),
  markAll: z.boolean().optional(),
  markAsUnread: z.boolean().optional(),
});

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/notifications");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    const { searchParams } = new URL(request.url);
    const params = parsePagination(searchParams, { defaultPageSize: 50, maxPageSize: 100 });
    const [rows, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: auth.user.id },
        orderBy: { createdAt: "desc" },
        skip: params.skip,
        take: params.take,
      }),
      prisma.notification.count({
        where: { userId: auth.user.id, readAt: null },
      }),
    ]);
    const page = buildPageResult(rows, params);

    return NextResponse.json({
      notifications: page.items,
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      unreadCount,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request) {
  const context = createApiRequestContext(request, "/api/notifications");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const parsed = await parseBody(request, notificationsPatchSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const body = parsed.data;

    if (body.markAll) {
      await prisma.notification.updateMany({
        where: { userId: auth.user.id, readAt: null },
        data: { readAt: new Date() },
      });
      return NextResponse.json({ success: true });
    }

    if (!body.notificationId) {
      return NextResponse.json(
        { error: "notificationId or markAll is required" },
        { status: 400 },
      );
    }

    const updated = await prisma.notification.updateMany({
      where: { id: body.notificationId, userId: auth.user.id },
      data: { readAt: body.markAsUnread ? null : new Date() },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Notification not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
