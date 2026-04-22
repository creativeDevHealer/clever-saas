import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import {
  getUnreadSummaryForCandidate,
  getUnreadSummaryForEmployer,
} from "@/lib/messaging-read-state";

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
      const { unreadMessages, unreadThreads } = await getUnreadSummaryForCandidate(candidateId);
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
      const { unreadMessages, unreadThreads } = await getUnreadSummaryForEmployer(employerId);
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
