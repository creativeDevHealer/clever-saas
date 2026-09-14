import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { adminForbiddenResponse, requireSession, adminUnauthorizedResponse } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { serializeMessage } from "@/lib/support";

export const runtime = "nodejs";

const MAX_BODY_LEN = 4000;

/**
 * Operator sends a message, or records an internal note (PRD §9.4).
 *
 * An internal note is stored on the thread but never delivered: it does
 * not notify the user, does not move `lastMessageAt`, and is filtered out
 * of the user-facing thread endpoint. That last part is what makes it
 * safe — the exclusion lives in the API, not in the UI.
 *
 * The hand-written `prisma as unknown as {...}` casts this route used to
 * carry are gone; those predated these models being in the generated
 * client and would drift from the schema without anything catching it.
 */
export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const context = createApiRequestContext(request, "/api/admin/support/threads/[id]/messages");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  try {
    const { id } = await ctx.params;
    const payload = (await request.json().catch(() => null)) as
      | { body?: string; attachments?: unknown; internalNote?: boolean }
      | null;
    const rawBody = typeof payload?.body === "string" ? payload.body.trim() : "";
    const attachments = Array.isArray(payload?.attachments) ? payload!.attachments : [];
    const internalNote = payload?.internalNote === true;

    if (!rawBody && attachments.length === 0) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }
    if (rawBody.length > MAX_BODY_LEN) {
      return NextResponse.json({ error: "Message is too long." }, { status: 400 });
    }
    if (internalNote && !rawBody) {
      return NextResponse.json({ error: "An internal note needs text." }, { status: 400 });
    }

    const thread = await prisma.supportThread.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!thread) {
      return NextResponse.json({ error: "Thread not found." }, { status: 404 });
    }

    const message = await prisma.supportMessage.create({
      data: {
        threadId: id,
        senderId: auth.user.id,
        fromOperator: true,
        internalNote,
        body: rawBody,
        attachments: attachments.length > 0 ? (attachments as never) : undefined,
      },
      select: {
        id: true,
        body: true,
        fromOperator: true,
        internalNote: true,
        createdAt: true,
        attachments: true,
        sender: { select: { id: true, fullName: true } },
      },
    });

    const now = new Date();
    await prisma.supportThread.update({
      where: { id },
      data: {
        // An internal note isn't conversation, so it must not bump the
        // thread up the inbox as though the user had been replied to.
        ...(internalNote ? {} : { lastMessageAt: now }),
        operatorLastReadAt: now,
      },
    });

    if (!internalNote) {
      // Operator reply fans out to the thread owner.
      await notify(thread.userId, {
        type: "SUPPORT_MESSAGE",
        title: "הודעה חדשה מצוות התמיכה",
        body: rawBody.slice(0, 200),
        data: { excerpt: rawBody.slice(0, 600) },
      }).catch((err) => logApiError(context, err, { phase: "support-reply-notify" }));
    }

    return NextResponse.json({
      message: { ...serializeMessage(message), internalNote: message.internalNote },
    });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to send message." }, { status: 500 });
  }
}
