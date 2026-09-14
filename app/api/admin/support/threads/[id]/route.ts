import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { adminForbiddenResponse, requireSession, adminUnauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadFullThread, serializeThread } from "@/lib/support";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const context = createApiRequestContext(request, "/api/admin/support/threads/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  try {
    const { id } = await ctx.params;
    const thread = await loadFullThread(id);
    if (!thread) {
      return NextResponse.json({ error: "Thread not found." }, { status: 404 });
    }
    return NextResponse.json({ thread: serializeThread(thread) });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to load thread." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const context = createApiRequestContext(request, "/api/admin/support/threads/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  try {
    const { id } = await ctx.params;
    await (prisma as unknown as {
      supportThread: {
        update: (args: {
          where: { id: string };
          data: { operatorLastReadAt: Date };
        }) => Promise<unknown>;
      };
    }).supportThread.update({
      where: { id },
      data: { operatorLastReadAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to mark thread as read." }, { status: 500 });
  }
}
