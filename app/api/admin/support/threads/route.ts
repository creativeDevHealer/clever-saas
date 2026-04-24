import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type ThreadListRow = {
  id: string;
  userId: string;
  lastMessageAt: Date | null;
  operatorLastReadAt: Date | null;
  createdAt: Date;
  user: { id: string; fullName: string; email: string; role: UserRole | null } | null;
  messages: Array<{
    body: string;
    fromOperator: boolean;
    createdAt: Date;
  }>;
};

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/support/threads");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    const threads = await (prisma as unknown as {
      supportThread: {
        findMany: (args: {
          orderBy: Array<{ lastMessageAt?: "desc"; createdAt?: "desc" }>;
          select: {
            id: true;
            userId: true;
            lastMessageAt: true;
            operatorLastReadAt: true;
            createdAt: true;
            user: { select: { id: true; fullName: true; email: true; role: true } };
            messages: {
              orderBy: { createdAt: "desc" };
              take: 1;
              select: { body: true; fromOperator: true; createdAt: true };
            };
          };
        }) => Promise<ThreadListRow[]>;
      };
    }).supportThread.findMany({
      orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        userId: true,
        lastMessageAt: true,
        operatorLastReadAt: true,
        createdAt: true,
        user: { select: { id: true, fullName: true, email: true, role: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, fromOperator: true, createdAt: true },
        },
      },
    });

    const serialized = await Promise.all(
      threads.map(async (t) => {
        const unread = await (prisma as unknown as {
          supportMessage: {
            count: (args: {
              where: {
                threadId: string;
                fromOperator: false;
                createdAt?: { gt: Date };
              };
            }) => Promise<number>;
          };
        }).supportMessage.count({
          where: {
            threadId: t.id,
            fromOperator: false,
            ...(t.operatorLastReadAt ? { createdAt: { gt: t.operatorLastReadAt } } : {}),
          },
        });
        const last = t.messages[0] ?? null;
        return {
          id: t.id,
          userId: t.userId,
          user: t.user,
          lastMessageAt: t.lastMessageAt?.toISOString() ?? null,
          createdAt: t.createdAt.toISOString(),
          unread,
          lastMessage: last
            ? {
                body: last.body,
                fromOperator: last.fromOperator,
                createdAt: last.createdAt.toISOString(),
              }
            : null,
        };
      }),
    );

    return NextResponse.json({ threads: serialized });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to load support threads." }, { status: 500 });
  }
}
