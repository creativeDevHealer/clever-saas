import { NotificationType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  markConversationReadForCandidate,
  markConversationReadForEmployer,
} from "@/lib/messaging-read-state";
import { prisma } from "@/lib/prisma";
import { messageSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

async function getConversationForUser(conversationId: string, userRole: UserRole, scopeId?: string) {
  if (!scopeId) return null;

  return prisma.conversation.findFirst({
    where: {
      id: conversationId,
      ...(userRole === UserRole.EMPLOYER
        ? { employerId: scopeId }
        : { candidateId: scopeId }),
    },
  });
}

export async function GET(_request: Request, { params }: Params) {
  const context = createApiRequestContext(_request, "/api/conversations/[id]/messages");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.role) {
    return forbiddenResponse("User role not set");
  }

  const { id } = await params;
  const scopeId = auth.user.role === UserRole.EMPLOYER ? auth.user.employer?.id : auth.user.candidate?.id;

  const conversation = await getConversationForUser(id, auth.user.role, scopeId);
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  try {
    const messages = await prisma.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: "asc" },
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    const now = new Date();
    try {
      if (auth.user.role === UserRole.CANDIDATE) {
        await markConversationReadForCandidate(id, now);
      } else if (auth.user.role === UserRole.EMPLOYER) {
        await markConversationReadForEmployer(id, now);
      }
    } catch (markError) {
      logApiError(context, markError);
    }

    return NextResponse.json({ messages });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/conversations/[id]/messages");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.role) {
    return forbiddenResponse("User role not set");
  }

  const { id } = await params;
  const scopeId = auth.user.role === UserRole.EMPLOYER ? auth.user.employer?.id : auth.user.candidate?.id;

  const conversation = await getConversationForUser(id, auth.user.role, scopeId);
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const parsed = await parseBody(request, messageSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const message = await prisma.message.create({
      data: {
        conversationId: id,
        senderId: auth.user.id,
        body: parsed.data.body,
      },
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    await prisma.conversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    });

    const existingMessageCount = await prisma.message.count({
      where: { conversationId: id },
    });

    if (existingMessageCount === 1) {
      let recipientUserId: string | undefined;

      if (auth.user.role === UserRole.EMPLOYER) {
        const candidate = await prisma.candidateProfile.findUnique({
          where: { id: conversation.candidateId },
          include: { user: { select: { id: true } } },
        });
        recipientUserId = candidate?.user.id;
      } else {
        const employer = await prisma.employerProfile.findUnique({
          where: { id: conversation.employerId },
          include: { user: { select: { id: true } } },
        });
        recipientUserId = employer?.user.id;
      }

      if (recipientUserId) {
        await prisma.notification.create({
          data: {
            userId: recipientUserId,
            type: NotificationType.MESSAGE,
            title: "New message",
            body: `${auth.user.fullName} sent you a message.`,
          },
        });
      }
    }

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
