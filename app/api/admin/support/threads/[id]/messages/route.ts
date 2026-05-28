import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { serializeMessage } from "@/lib/support";

export const runtime = "nodejs";

const MAX_BODY_LEN = 4000;

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const context = createApiRequestContext(request, "/api/admin/support/threads/[id]/messages");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    const { id } = await ctx.params;
    const payload = (await request.json().catch(() => null)) as
      | { body?: string; attachments?: unknown }
      | null;
    const rawBody = typeof payload?.body === "string" ? payload.body.trim() : "";
    const attachments = Array.isArray(payload?.attachments) ? payload!.attachments : [];

    if (!rawBody && attachments.length === 0) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }
    if (rawBody.length > MAX_BODY_LEN) {
      return NextResponse.json({ error: "Message is too long." }, { status: 400 });
    }

    const thread = await (prisma as unknown as {
      supportThread: {
        findUnique: (args: { where: { id: string }; select: { id: true; userId: true } }) => Promise<{ id: string; userId: string } | null>;
      };
    }).supportThread.findUnique({ where: { id }, select: { id: true, userId: true } });
    if (!thread) {
      return NextResponse.json({ error: "Thread not found." }, { status: 404 });
    }

    const message = await (prisma as unknown as {
      supportMessage: {
        create: (args: {
          data: {
            threadId: string;
            senderId: string;
            fromOperator: boolean;
            body: string;
            attachments: unknown;
          };
          select: {
            id: true;
            body: true;
            fromOperator: true;
            createdAt: true;
            attachments: true;
            sender: { select: { id: true; fullName: true } };
          };
        }) => Promise<Parameters<typeof serializeMessage>[0]>;
      };
    }).supportMessage.create({
      data: {
        threadId: id,
        senderId: auth.user.id,
        fromOperator: true,
        body: rawBody,
        attachments: attachments.length > 0 ? attachments : undefined,
      },
      select: {
        id: true,
        body: true,
        fromOperator: true,
        createdAt: true,
        attachments: true,
        sender: { select: { id: true, fullName: true } },
      },
    });

    const now = new Date();
    await (prisma as unknown as {
      supportThread: {
        update: (args: {
          where: { id: string };
          data: { lastMessageAt: Date; operatorLastReadAt: Date };
        }) => Promise<unknown>;
      };
    }).supportThread.update({
      where: { id },
      data: { lastMessageAt: now, operatorLastReadAt: now },
    });

    // PRD §4 — operator reply fans out to the thread owner.
    await notify(thread.userId, {
      type: "SUPPORT_MESSAGE",
      title: "הודעה חדשה מצוות התמיכה",
      body: rawBody.slice(0, 200),
      data: { excerpt: rawBody.slice(0, 600) },
    }).catch((err) => logApiError(context, err, { phase: "support-reply-notify" }));

    return NextResponse.json({ message: serializeMessage(message) });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to send message." }, { status: 500 });
  }
}
