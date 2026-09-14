/**
 * Start a support conversation from the admin side (PRD §9.5).
 *
 * Reachable from the employer, candidate and job detail pages — a job
 * simply resolves to its employer's user, which is what §9.5 asks for
 * ("job detail page, to the employer").
 *
 * A user has at most one support thread (SupportThread.userId is unique),
 * so this creates the thread if it's the user's first contact and appends
 * to the existing one otherwise.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const bodySchema = z
  .object({
    /** Target user. Provide this or `jobId`, not both. */
    userId: z.string().min(1).optional(),
    /** Job to contact the owning employer about. */
    jobId: z.string().min(1).optional(),
    body: z.string().trim().min(1).max(4000),
  })
  .refine((d) => Boolean(d.userId) !== Boolean(d.jobId), {
    message: "Provide exactly one of userId or jobId.",
  });

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/support/start");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  try {
    let targetUserId = data.userId ?? null;

    if (data.jobId) {
      const job = await prisma.jobPosting.findUnique({
        where: { id: data.jobId },
        select: { employer: { select: { userId: true } } },
      });
      if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
      targetUserId = job.employer.userId;
    }

    if (!targetUserId) {
      return NextResponse.json({ error: "No recipient resolved" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true },
    });
    if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (target.role === UserRole.ADMIN) {
      return NextResponse.json(
        { error: "Support threads are for employers and candidates." },
        { status: 400 },
      );
    }

    const now = new Date();
    const thread = await prisma.supportThread.upsert({
      where: { userId: target.id },
      create: {
        userId: target.id,
        lastMessageAt: now,
        operatorLastReadAt: now,
      },
      update: {
        lastMessageAt: now,
        operatorLastReadAt: now,
        // An admin reaching out reopens a closed conversation — otherwise
        // the reply would land in a thread nobody is watching.
        closedAt: null,
      },
      select: { id: true },
    });

    await prisma.supportMessage.create({
      data: {
        threadId: thread.id,
        senderId: auth.user.id,
        fromOperator: true,
        body: data.body,
      },
    });

    await notify(target.id, {
      type: "SUPPORT_MESSAGE",
      title: "הודעה חדשה מצוות התמיכה",
      body: data.body.slice(0, 200),
      data: { excerpt: data.body.slice(0, 600) },
    }).catch((err) => logApiError(context, err, { phase: "support-start-notify" }));

    return NextResponse.json({ ok: true, threadId: thread.id });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
