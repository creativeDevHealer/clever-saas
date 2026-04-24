import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getOrCreateThreadForUser,
  loadFullThreadByUser,
  serializeThread,
} from "@/lib/support";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/support/thread");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    await getOrCreateThreadForUser(auth.user.id);
    const thread = await loadFullThreadByUser(auth.user.id);
    if (!thread) {
      return NextResponse.json({ error: "Thread missing." }, { status: 500 });
    }
    return NextResponse.json({ thread: serializeThread(thread) });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to load support thread." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const context = createApiRequestContext(request, "/api/support/thread");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    await getOrCreateThreadForUser(auth.user.id);
    await (prisma as unknown as {
      supportThread: {
        update: (args: {
          where: { userId: string };
          data: { userLastReadAt: Date };
        }) => Promise<unknown>;
      };
    }).supportThread.update({
      where: { userId: auth.user.id },
      data: { userLastReadAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to mark thread as read." }, { status: 500 });
  }
}
