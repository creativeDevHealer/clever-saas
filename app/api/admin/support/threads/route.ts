/**
 * Support inbox (PRD §9.1, §9.2).
 *
 * Query params: q, unread (yes), userType (EMPLOYER|CANDIDATE),
 * tag (SupportTag), state (OPEN|CLOSED).
 *
 * Two things changed here in Phase 2 beyond the new filters. The route no
 * longer casts `prisma` through hand-written structural types — those were
 * a workaround from before these models were in the generated client, and
 * they silently drift from the schema. And unread counts now come from a
 * single grouped query instead of one COUNT per thread, which was an N+1
 * that got slower with every new conversation.
 */

import { NextResponse } from "next/server";
import { Prisma, SupportTag, UserRole } from "@prisma/client";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { adminForbiddenResponse, requireSession, adminUnauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/support/threads");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const userType = searchParams.get("userType")?.trim();
  const tag = searchParams.get("tag")?.trim();
  const state = searchParams.get("state")?.trim();
  const unreadOnly = searchParams.get("unread") === "yes";

  try {
    const and: Prisma.SupportThreadWhereInput[] = [];

    if (q) {
      and.push({
        OR: [
          { user: { fullName: { contains: q, mode: "insensitive" } } },
          { user: { email: { contains: q, mode: "insensitive" } } },
          { messages: { some: { body: { contains: q, mode: "insensitive" } } } },
        ],
      });
    }
    if (userType === "EMPLOYER" || userType === "CANDIDATE") {
      and.push({ user: { role: userType } });
    }
    if (tag && tag in SupportTag) {
      and.push({ tag: tag as SupportTag });
    }
    if (state === "OPEN") and.push({ closedAt: null });
    else if (state === "CLOSED") and.push({ closedAt: { not: null } });

    const threads = await prisma.supportThread.findMany({
      where: and.length > 0 ? { AND: and } : {},
      orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
      take: 200,
      select: {
        id: true,
        userId: true,
        lastMessageAt: true,
        operatorLastReadAt: true,
        tag: true,
        closedAt: true,
        createdAt: true,
        user: { select: { id: true, fullName: true, email: true, role: true } },
        messages: {
          // Internal notes are operator scratch, not conversation — they
          // must not become the preview line in the inbox.
          where: { internalNote: false },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, fromOperator: true, createdAt: true },
        },
      },
    });

    // Unread = inbound messages newer than the operator's last read. One
    // grouped query for all threads rather than a COUNT per thread.
    const unreadRows = await prisma.supportMessage.groupBy({
      by: ["threadId"],
      where: {
        threadId: { in: threads.map((t) => t.id) },
        fromOperator: false,
        internalNote: false,
      },
      _count: { _all: true },
      _max: { createdAt: true },
    });

    // groupBy can't express "newer than this thread's own read marker", so
    // the per-thread cutoff is applied here. Threads whose newest inbound
    // message predates the read marker are simply read.
    const unreadByThread = new Map<string, { total: number; newest: Date | null }>(
      unreadRows.map((r) => [r.threadId, { total: r._count._all, newest: r._max.createdAt }]),
    );

    const needsExactCount = threads.filter((t) => {
      const row = unreadByThread.get(t.id);
      if (!row || row.total === 0) return false;
      if (!t.operatorLastReadAt) return false; // never read → all unread
      return row.newest != null && row.newest > t.operatorLastReadAt;
    });

    // Only threads that actually have unread activity need the precise
    // number, which keeps this bounded to the handful an operator is
    // behind on rather than every conversation ever opened.
    const exactCounts = new Map<string, number>();
    for (const thread of needsExactCount) {
      exactCounts.set(
        thread.id,
        await prisma.supportMessage.count({
          where: {
            threadId: thread.id,
            fromOperator: false,
            internalNote: false,
            createdAt: { gt: thread.operatorLastReadAt! },
          },
        }),
      );
    }

    const serialized = threads.map((t) => {
      const grouped = unreadByThread.get(t.id);
      const unread = !t.operatorLastReadAt
        ? (grouped?.total ?? 0)
        : (exactCounts.get(t.id) ?? 0);
      const last = t.messages[0] ?? null;
      return {
        id: t.id,
        userId: t.userId,
        user: t.user,
        tag: t.tag,
        closedAt: t.closedAt?.toISOString() ?? null,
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
    });

    return NextResponse.json({
      threads: unreadOnly ? serialized.filter((t) => t.unread > 0) : serialized,
    });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to load support threads." }, { status: 500 });
  }
}
