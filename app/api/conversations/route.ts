import { NotificationType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { buildEmployerMaskedIdentity, redactEmailForEmployer } from "@/lib/employer-candidate-privacy";
import {
  countUnreadMessagesForCandidate,
  countUnreadMessagesForEmployer,
} from "@/lib/messaging-read-state";
import { prisma } from "@/lib/prisma";
import { createConversationSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/conversations");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.role) {
    return forbiddenResponse("User role not set");
  }

  try {
    const conversations = await prisma.conversation.findMany({
      where:
        auth.user.role === UserRole.EMPLOYER
          ? { employerId: auth.user.employer?.id }
          : { candidateId: auth.user.candidate?.id },
      include: {
        candidate: {
          include: {
            user: {
              select: { id: true, fullName: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        employer: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        job: {
          select: { id: true, title: true, adVisibility: true },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const employerId = auth.user.role === UserRole.EMPLOYER ? auth.user.employer?.id : undefined;
    const applicationPairs =
      employerId != null
        ? conversations.filter((c) => c.jobId != null).map((c) => ({
          candidateId: c.candidateId,
          jobId: c.jobId as string,
        }))
        : [];
    const applicationHits =
      employerId != null && applicationPairs.length > 0
        ? await prisma.application.findMany({
          where: {
            employerId,
            OR: applicationPairs.map((p) => ({
              candidateId: p.candidateId,
              jobId: p.jobId,
            })),
          },
          select: { candidateId: true, jobId: true },
        })
        : [];
    const revealedApplicationKeys = new Set(
      applicationHits.map((a) => `${a.candidateId}:${a.jobId}`),
    );

    const withUnread = await Promise.all(
      conversations.map(async (conversation) => {
        const row = conversation as unknown as {
          id: string;
          candidateLastReadAt: Date | null;
          employerLastReadAt: Date | null;
        };
        const unreadCount =
          auth.user.role === UserRole.CANDIDATE
            ? await countUnreadMessagesForCandidate({
                id: row.id,
                candidateLastReadAt: row.candidateLastReadAt,
              })
            : await countUnreadMessagesForEmployer({
                id: row.id,
                employerLastReadAt: row.employerLastReadAt,
              });
        return { conversation, unreadCount };
      }),
    );

    return NextResponse.json({
      conversations: withUnread.map(({ conversation, unreadCount }) => {
        const identityHidden =
          auth.user.role === UserRole.CANDIDATE &&
          (conversation.job?.adVisibility === "Anonymous" ||
            conversation.employer.companyAnonymous === true);
        const identityRevealedEmployer =
          auth.user.role === UserRole.EMPLOYER &&
          conversation.jobId != null &&
          revealedApplicationKeys.has(`${conversation.candidateId}:${conversation.jobId}`);
        const candidateFullName =
          auth.user.role === UserRole.EMPLOYER && !identityRevealedEmployer
            ? buildEmployerMaskedIdentity({
              fullName: conversation.candidate.user.fullName,
              firstName: conversation.candidate.user.firstName,
              lastName: conversation.candidate.user.lastName,
            }).fullName
            : conversation.candidate.user.fullName;
        return {
          id: conversation.id,
          candidate: {
            id: conversation.candidate.id,
            userId: conversation.candidate.user.id,
            fullName: candidateFullName,
            email:
              auth.user.role === UserRole.EMPLOYER
                ? redactEmailForEmployer(
                  conversation.candidate.user.email,
                  !identityRevealedEmployer,
                )
                : conversation.candidate.user.email,
            profilePictureUrl: conversation.candidate.profilePictureUrl ?? null,
          },
          employer: {
            id: conversation.employer.id,
            userId: conversation.employer.user.id,
            fullName: identityHidden ? "" : conversation.employer.user.fullName,
            email: conversation.employer.user.email,
            companyName: identityHidden ? null : conversation.employer.companyName,
            logoUrl: identityHidden ? null : conversation.employer.logoUrl ?? null,
            identityHidden,
          },
          job: conversation.job,
          lastMessage: conversation.messages[0] ?? null,
          updatedAt: conversation.updatedAt,
          unreadCount,
        };
      }),
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/conversations");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const parsed = await parseBody(request, createConversationSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const candidate = await prisma.candidateProfile.findUnique({
      where: { id: parsed.data.candidateId },
      include: {
        user: { select: { id: true, fullName: true } },
      },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }

    let conversation = await prisma.conversation.findFirst({
      where: {
        employerId: auth.user.employer.id,
        candidateId: candidate.id,
        jobId: parsed.data.jobId ?? null,
      },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          employerId: auth.user.employer.id,
          candidateId: candidate.id,
          jobId: parsed.data.jobId ?? null,
          createdById: auth.user.id,
        },
      });
    }

    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: auth.user.id,
        body: parsed.data.initialMessage,
      },
    });

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    await prisma.notification.create({
      data: {
        userId: candidate.user.id,
        type: NotificationType.MESSAGE,
        title: "New message from employer",
        body: `${auth.user.fullName} sent you a new message.`,
      },
    });

    return NextResponse.json({ conversation, message }, { status: 201 });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
