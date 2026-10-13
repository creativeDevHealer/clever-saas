import { UserRole } from "@prisma/client";
import { NextResponse, after } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { getApplyReminderState, sendApplyReminder } from "@/lib/apply-reminders";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ id: string }>;
};

/** Current apply-reminder state for one of the employer's jobs. */
export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]/apply-reminder");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id } = await params;
  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id },
      select: { id: true, employerId: true, status: true, publishedAt: true },
    });
    if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
    if (job.employerId !== auth.user.employer.id) return forbiddenResponse();

    return NextResponse.json({ state: await getApplyReminderState(job) });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

/**
 * Send "שגרו תזכורת להגשת מועמדות" for a live job. All rules (24h live,
 * 48h cooldown, 2 free sends) are enforced in lib/apply-reminders.ts.
 * Notifications are dispatched after the response is sent.
 */
export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]/apply-reminder");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id } = await params;
  try {
    const result = await sendApplyReminder({
      jobId: id,
      employerId: auth.user.employer.id,
      sentById: auth.user.id,
    });

    if (!result.ok) {
      switch (result.code) {
        case "NOT_FOUND":
          return NextResponse.json({ error: "Job not found" }, { status: 404 });
        case "FORBIDDEN":
          return forbiddenResponse("Not allowed to send reminders for this job");
        case "CONFLICT":
          return NextResponse.json(
            { error: "A reminder for this job is already being sent.", code: "CONFLICT" },
            { status: 409 },
          );
        case "NOT_AVAILABLE":
          return NextResponse.json(
            {
              error: "Apply reminder is not available for this job right now.",
              code: "NOT_AVAILABLE",
              state: result.state,
            },
            { status: 409 },
          );
      }
    }

    after(async () => {
      try {
        await result.dispatch();
      } catch (error) {
        logApiError(context, error);
      }
    });

    return NextResponse.json({ recipientCount: result.recipientCount, state: result.state });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
