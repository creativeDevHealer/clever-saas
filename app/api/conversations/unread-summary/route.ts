import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import {
  countUnreadMessagesForCandidate,
  countUnreadMessagesForEmployer,
} from "@/lib/messaging-read-state";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/conversations/unread-summary");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.role) {
    return forbiddenResponse("User role not set");
  }

  try {
    if (auth.user.role === UserRole.CANDIDATE) {
      const candidateId = auth.user.candidate?.id;
      if (!candidateId) {
        return NextResponse.json({ unreadThreads: 0, unreadMessages: 0, hasUnread: false });
      }
      const conversations = await prisma.conversation.findMany({
        where: { candidateId },
      });
      let unreadMessages = 0;
      let unreadThreads = 0;
      for (const c of conversations) {
        const row = c as unknown as {
          id: string;
          candidateLastReadAt: Date | null;
        };
        const n = await countUnreadMessagesForCandidate({
          id: row.id,
          candidateLastReadAt: row.candidateLastReadAt,
        });
        unreadMessages += n;
        if (n > 0) unreadThreads += 1;
      }
      return NextResponse.json({
        unreadThreads,
        unreadMessages,
        hasUnread: unreadMessages > 0,
      });
    }

    if (auth.user.role === UserRole.EMPLOYER) {
      const employerId = auth.user.employer?.id;
      if (!employerId) {
        return NextResponse.json({ unreadThreads: 0, unreadMessages: 0, hasUnread: false });
      }
      const conversations = await prisma.conversation.findMany({
        where: { employerId },
      });
      let unreadMessages = 0;
      let unreadThreads = 0;
      for (const c of conversations) {
        const row = c as unknown as {
          id: string;
          employerLastReadAt: Date | null;
        };
        const n = await countUnreadMessagesForEmployer({
          id: row.id,
          employerLastReadAt: row.employerLastReadAt,
        });
        unreadMessages += n;
        if (n > 0) unreadThreads += 1;
      }
      return NextResponse.json({
        unreadThreads,
        unreadMessages,
        hasUnread: unreadMessages > 0,
      });
    }

    return NextResponse.json({ unreadThreads: 0, unreadMessages: 0, hasUnread: false });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
