import { CandidatePipelineStage, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function getPublicCandidateName(fullName: string, hideIdentity: boolean) {
  if (!hideIdentity) {
    return fullName;
  }
  const firstName = fullName.trim().split(/\s+/)[0];
  return firstName || "Anonymous";
}

const stageMap: Record<string, CandidatePipelineStage | undefined> = {
  all: undefined,
  new: CandidatePipelineStage.NEW,
  contacted: CandidatePipelineStage.CONTACTED,
  interview: CandidatePipelineStage.INTERVIEW,
  hired: CandidatePipelineStage.HIRED,
};

export async function GET(request: Request) {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
  const stage = stageMap[searchParams.get("stage") ?? "all"];
  const agentType = searchParams.get("agentType") ?? "";

  const applications = await prisma.application.findMany({
    where: {
      employerId: auth.user.employer.id,
      stage: stage ?? undefined,
      candidate: {
        agentType: agentType || undefined,
      },
      OR: q
        ? [
            { candidateUser: { fullName: { contains: q, mode: "insensitive" } } },
            { job: { title: { contains: q, mode: "insensitive" } } },
          ]
        : undefined,
    },
    include: {
      candidate: true,
      candidateUser: {
        select: { fullName: true, email: true, id: true },
      },
      job: {
        select: { title: true, id: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const rows = await Promise.all(
    applications.map(async (application) => {
      const match = await prisma.candidateJobMatch.findUnique({
        where: {
          candidateId_jobId: {
            candidateId: application.candidateId,
            jobId: application.jobId,
          },
        },
      });

      return {
        applicationId: application.id,
        candidateId: application.candidate.id,
        candidateUserId: application.candidateUser.id,
        candidateName: getPublicCandidateName(
          application.candidateUser.fullName,
          application.candidate.hideCurrentEmployer,
        ),
        candidateEmail: application.candidate.hideCurrentEmployer
          ? null
          : application.candidateUser.email,
        agentType: application.candidate.agentType,
        jobId: application.job.id,
        jobTitle: application.job.title,
        stage: application.stage,
        note: application.note,
        fitPercent: match?.scorePercent ?? 0,
        updatedAt: application.updatedAt,
      };
    }),
  );

  return NextResponse.json({ candidates: rows });
}

export async function PATCH(request: Request) {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const body = (await request.json()) as {
    applicationId?: string;
    stage?: CandidatePipelineStage;
  };
  if (!body.applicationId || !body.stage) {
    return NextResponse.json({ error: "applicationId and stage are required" }, { status: 400 });
  }

  const updated = await prisma.application.updateMany({
    where: {
      id: body.applicationId,
      employerId: auth.user.employer.id,
    },
    data: {
      stage: body.stage,
    },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
