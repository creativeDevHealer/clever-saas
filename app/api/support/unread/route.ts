import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/support/unread");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    const thread = await (prisma as unknown as {
      supportThread: {
        findUnique: (args: {
          where: { userId: string };
          select: { id: true; userLastReadAt: true };
        }) => Promise<{ id: string; userLastReadAt: Date | null } | null>;
      };
    }).supportThread.findUnique({
      where: { userId: auth.user.id },
      select: { id: true, userLastReadAt: true },
    });

    if (!thread) {
      return NextResponse.json({ unread: 0, hasThread: false });
    }

    const unread = await (prisma as unknown as {
      supportMessage: {
        count: (args: {
          where: {
            threadId: string;
            fromOperator: true;
            createdAt?: { gt: Date };
          };
        }) => Promise<number>;
      };
    }).supportMessage.count({
      where: {
        threadId: thread.id,
        fromOperator: true,
        ...(thread.userLastReadAt ? { createdAt: { gt: thread.userLastReadAt } } : {}),
      },
    });

    return NextResponse.json({ unread, hasThread: true });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ unread: 0, hasThread: false });
  }
}
