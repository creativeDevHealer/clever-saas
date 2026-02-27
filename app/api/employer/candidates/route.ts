import { CandidatePipelineStage, NotificationType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { serverErrorResponse } from "@/lib/api";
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
  const context = createApiRequestContext(request, "/api/employer/candidates");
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

  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
    const stage = stageMap[searchParams.get("stage") ?? "all"];
    const agentType = searchParams.get("agentType")?.trim() ?? "";
    const shortlistedOnly =
      searchParams.get("shortlisted") === "1" ||
      searchParams.get("shortlisted") === "true";

    const applications = await prisma.application.findMany({
      where: {
        employerId: auth.user.employer.id,
        stage: stage ?? undefined,
        candidate: {
          agentType: agentType
            ? { contains: agentType, mode: "insensitive" as const }
            : undefined,
          favorites: shortlistedOnly
            ? {
                some: {
                  employerId: auth.user.employer.id,
                },
              }
            : undefined,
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

    const candidateIds = Array.from(new Set(applications.map((application) => application.candidateId)));
    const jobIds = Array.from(new Set(applications.map((application) => application.jobId)));

    const [matches, favorites] = await Promise.all([
      prisma.candidateJobMatch.findMany({
        where: {
          candidateId: { in: candidateIds },
          jobId: { in: jobIds },
        },
      }),
      prisma.employerCandidateFavorite.findMany({
        where: {
          employerId: auth.user.employer.id,
          candidateId: { in: candidateIds },
        },
        select: { candidateId: true },
      }),
    ]);

    const matchByPair = new Map<string, number>();
    for (const match of matches) {
      matchByPair.set(`${match.candidateId}:${match.jobId}`, match.scorePercent);
    }

    const shortlistedCandidateIds = new Set(favorites.map((favorite) => favorite.candidateId));

    const rows = applications.map((application) => {
      const matchKey = `${application.candidateId}:${application.jobId}`;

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
        fitPercent: matchByPair.get(matchKey) ?? 0,
        updatedAt: application.updatedAt,
        shortlisted: shortlistedCandidateIds.has(application.candidate.id),
      };
    });

    return NextResponse.json({ candidates: rows });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/candidates");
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

  try {
    const body = (await request.json()) as {
      applicationId?: string;
      stage?: CandidatePipelineStage;
    };
    if (!body.applicationId || !body.stage) {
      return NextResponse.json({ error: "applicationId and stage are required" }, { status: 400 });
    }

    const application = await prisma.application.findFirst({
      where: {
        id: body.applicationId,
        employerId: auth.user.employer.id,
      },
      select: {
        id: true,
        candidateUserId: true,
        stage: true,
      },
    });

    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    await prisma.application.update({
      where: {
        id: application.id,
      },
      data: {
        stage: body.stage,
      },
    });

    if (application.stage !== body.stage) {
      await prisma.notification.create({
        data: {
          userId: application.candidateUserId,
          type: NotificationType.APPLICATION,
          title: "Application status updated",
          body: `Your application moved to: ${body.stage.toLowerCase()}.`,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
