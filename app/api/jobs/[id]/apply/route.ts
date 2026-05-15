import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { applyJobSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]/apply");
  const auth = await requireSession(["CANDIDATE"]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  const { id } = await params;
  const parsed = await parseBody(request, applyJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: {
        employer: {
          select: { id: true, userId: true, companyName: true },
        },
      },
    });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (job.status !== "LIVE") {
      return NextResponse.json({ error: "Job is not live" }, { status: 400 });
    }

    const [rejected, existing] = await Promise.all([
      prisma.employerCandidateJobRejection.findUnique({
        where: {
          employerId_candidateId_jobId: {
            employerId: job.employerId,
            candidateId: auth.user.candidate.id,
            jobId: job.id,
          },
        },
        select: { id: true },
      }),
      prisma.application.findFirst({
        where: {
          candidateId: auth.user.candidate.id,
          jobId: job.id,
        },
        select: { id: true },
      }),
    ]);

    if (rejected) {
      return NextResponse.json(
        { error: "You cannot apply to this job.", code: "JOB_ACCESS_REVOKED" },
        { status: 403 },
      );
    }
    if (existing) {
      return NextResponse.json({ error: "Already applied to this job" }, { status: 409 });
    }

    const [application] = await Promise.all([
      prisma.application.create({
        data: {
          candidateId: auth.user.candidate.id,
          candidateUserId: auth.user.id,
          employerId: job.employer.id,
          jobId: job.id,
          note: parsed.data.note ?? null,
          stage: "NEW",
        },
      }),
      prisma.notification.create({
        data: {
          userId: job.employer.userId,
          type: "APPLICATION",
          title: "התקבלה מועמדות חדשה",
          body: `${auth.user.fullName} הגיש/ה מועמדות למשרה "${job.title}"`,
          jobId: job.id,
        } as any,
      }),
    ]);

    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
