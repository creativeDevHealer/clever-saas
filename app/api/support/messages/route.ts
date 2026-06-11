import { after, NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import { notifyAdminsOfSupportMessage } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { getOrCreateThreadForUser, serializeMessage } from "@/lib/support";

export const runtime = "nodejs";

const MAX_BODY_LEN = 4000;

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/support/messages");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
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

    const thread = await getOrCreateThreadForUser(auth.user.id);
    const now = new Date();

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
        threadId: thread.id,
        senderId: auth.user.id,
        fromOperator: false,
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

    await (prisma as unknown as {
      supportThread: {
        update: (args: {
          where: { id: string };
          data: { lastMessageAt: Date; userLastReadAt: Date };
        }) => Promise<unknown>;
      };
    }).supportThread.update({
      where: { id: thread.id },
      data: { lastMessageAt: now, userLastReadAt: now },
    });

    // Alert admins/operators that a user replied. Deferred post-response so
    // the sender's request isn't blocked on the admin fan-out (email).
    const senderName = message.sender?.fullName?.trim() || "משתמש";
    const excerpt = rawBody.slice(0, 200) || "(קובץ מצורף)";
    after(async () => {
      try {
        await notifyAdminsOfSupportMessage({ senderName, excerpt });
      } catch (err) {
        logApiError(context, err, { phase: "support-admin-notify" });
      }
    });

    return NextResponse.json({ message: serializeMessage(message) });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to send message." }, { status: 500 });
  }
}
