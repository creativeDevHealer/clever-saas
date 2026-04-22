import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  cancelCandidateRejectionSchema,
  rejectCandidateForJobSchema,
} from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/employer/candidates/[id]/reject");
  const auth = await requireSession(["EMPLOYER"]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id: candidateId } = await params;
  const parsed = await parseBody(request, rejectCandidateForJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { jobId, reason } = parsed.data;

  try {
    const [candidate, job, existing] = await Promise.all([
      prisma.candidateProfile.findUnique({
        where: { id: candidateId },
        include: { user: { select: { id: true } } },
      }),
      prisma.jobPosting.findFirst({
        where: { id: jobId, employerId: auth.user.employer.id },
        select: { id: true, title: true, employerId: true },
      }),
      prisma.employerCandidateJobRejection.findUnique({
        where: {
          employerId_candidateId_jobId: {
            employerId: auth.user.employer.id,
            candidateId,
            jobId,
          },
        },
      }),
    ]);

    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (existing) {
      return NextResponse.json({ error: "Candidate is already rejected for this job" }, { status: 409 });
    }

    await prisma.$transaction([
      prisma.employerCandidateJobRejection.create({
        data: {
          employerId: auth.user.employer.id,
          candidateId,
          jobId,
          reason: reason.trim(),
          createdById: auth.user.id,
        },
      }),
      prisma.notification.create({
        data: {
          userId: candidate.user.id,
          type: NotificationType.REJECTION,
          title: `You are rejected for "${job.title}"`,
          body: `The employer has decided not to move forward with your candidacy for this role. Reason: ${reason.trim()}`,
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/employer/candidates/[id]/reject");
  const auth = await requireSession(["EMPLOYER"]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id: candidateId } = await params;
  const jobIdParam = new URL(request.url).searchParams.get("jobId");
  const parsed = cancelCandidateRejectionSchema.safeParse({ jobId: jobIdParam ?? "" });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "jobId query parameter is required", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { jobId } = parsed.data;

  try {
    const [candidate, job, existing] = await Promise.all([
      prisma.candidateProfile.findUnique({
        where: { id: candidateId },
        include: { user: { select: { id: true } } },
      }),
      prisma.jobPosting.findFirst({
        where: { id: jobId, employerId: auth.user.employer.id },
        select: { id: true, title: true },
      }),
      prisma.employerCandidateJobRejection.findUnique({
        where: {
          employerId_candidateId_jobId: {
            employerId: auth.user.employer.id,
            candidateId,
            jobId,
          },
        },
      }),
    ]);

    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (!existing) {
      return NextResponse.json({ error: "No rejection found for this job" }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.employerCandidateJobRejection.delete({
        where: { id: existing.id },
      }),
      prisma.notification.create({
        data: {
          userId: candidate.user.id,
          type: NotificationType.REJECTION,
          title: `Rejection withdrawn for "${job.title}"`,
          body: "The employer has cancelled your rejection for this role. Your application may be considered again.",
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
