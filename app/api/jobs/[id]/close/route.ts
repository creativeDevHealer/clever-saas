import { JobStatus, NotificationType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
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

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]/close");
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
      select: { id: true, employerId: true, status: true, title: true },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (job.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to close this job");
    }

    if (job.status !== JobStatus.LIVE) {
      return jsonError(context, 400, "Only live jobs can be closed.");
    }

    const updated = await prisma.jobPosting.update({
      where: { id: job.id },
      data: {
        status: JobStatus.CLOSED,
      },
    });

    await prisma.notification.create({
      data: {
        userId: auth.user.id,
        type: NotificationType.EXPIRY,
        title: "המשרה נסגרה",
        body: `המשרה "${job.title}" נסגרה.`,
        jobId: job.id,
      } as any,
    });

    return NextResponse.json({ job: updated });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
