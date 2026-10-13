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
    // Load first; only the very first visit needs the create + reload.
    let thread = await loadFullThreadByUser(auth.user.id);
    if (!thread) {
      await getOrCreateThreadForUser(auth.user.id);
      thread = await loadFullThreadByUser(auth.user.id);
    }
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
    // Single round trip: creates the thread on first use, otherwise just
    // stamps the read marker.
    const readAt = new Date();
    await (prisma as unknown as {
      supportThread: {
        upsert: (args: {
          where: { userId: string };
          create: { userId: string; userLastReadAt: Date };
          update: { userLastReadAt: Date };
        }) => Promise<unknown>;
      };
    }).supportThread.upsert({
      where: { userId: auth.user.id },
      create: { userId: auth.user.id, userLastReadAt: readAt },
      update: { userLastReadAt: readAt },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to mark thread as read." }, { status: 500 });
  }
}
