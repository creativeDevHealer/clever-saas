import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

function getPublicCandidateName(fullName: string, hideIdentity: boolean) {
  if (!hideIdentity) {
    return fullName;
  }
  const firstName = fullName.trim().split(/\s+/)[0];
  return firstName || "Anonymous";
}

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/employer/candidates/[id]");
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
    const { id } = await params;

    const candidate = await prisma.candidateProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        employmentHistory: {
          orderBy: [{ startYear: "desc" }, { startMonth: "desc" }],
        },
        assessment: {
          select: {
            confidenceScore: true,
            objectionHandlingScore: true,
            proactivityScore: true,
            resilienceScore: true,
          },
        },
      },
    });

    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }

    const application = await prisma.application.findFirst({
      where: {
        candidateId: candidate.id,
        employerId: auth.user.employer.id,
      },
      include: {
        job: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const match = application
      ? await prisma.candidateJobMatch.findUnique({
        where: {
          candidateId_jobId: {
            candidateId: candidate.id,
            jobId: application.job.id,
          },
        },
      })
      : null;

    return NextResponse.json({
      candidate: {
        id: candidate.id,
        fullName: getPublicCandidateName(candidate.user.fullName, candidate.hideCurrentEmployer),
        firstName: candidate.hideCurrentEmployer ? null : candidate.user.firstName,
        lastName: candidate.hideCurrentEmployer ? null : candidate.user.lastName,
        email: candidate.hideCurrentEmployer ? null : candidate.user.email,
        phone: candidate.hideCurrentEmployer ? null : candidate.user.phone,
        agentType: candidate.agentType,
        availability: candidate.availability,
        leadTypes: candidate.leadTypes,
        baseSalaryExpectation: candidate.baseSalaryExpectation,
        totalSalaryExpectation: candidate.totalSalaryExpectation,
        region: candidate.region,
        city: candidate.city,
        residenceCity: candidate.residenceCity,
        positionScope: candidate.positionScope,
        employmentType: candidate.employmentType,
        interactionType: candidate.interactionType,
        employmentExtent: candidate.employmentExtent,
        geographicFocus: candidate.geographicFocus,
        languages: candidate.languages,
        experienceBracket: candidate.experienceBracket,
        customerTypes: candidate.customerTypes,
        about: candidate.about,
        achievements: candidate.achievements,
        hideCurrentEmployer: candidate.hideCurrentEmployer,
        currentEmployerName: candidate.hideCurrentEmployer ? null : candidate.currentEmployerName,
        candidateExpectations: candidate.candidateExpectations,
        profilePictureUrl: candidate.profilePictureUrl,
        resumeUrl: candidate.resumeUrl,
        coverLetterUrl: candidate.coverLetterUrl,
        introVideoUrl: candidate.introVideoUrl,
        salesCallRecordingUrl: candidate.salesCallRecordingUrl,
        otherFileUrl: candidate.otherFileUrl,
        educationInstitution: candidate.educationInstitution,
        educationProgram: candidate.educationProgram,
        educationStartYear: candidate.educationStartYear,
        educationEndYear: candidate.educationEndYear,
        certificationIssuer: candidate.certificationIssuer,
        certificationName: candidate.certificationName,
        certificationStartYear: candidate.certificationStartYear,
        certificationEndYear: candidate.certificationEndYear,
        employmentHistory: candidate.employmentHistory,
        assessment: candidate.assessment,
        fitPercent: match?.scorePercent ?? 0,
        applicationNote: application?.note ?? null,
        appliedFor: application?.job.title ?? null,
      },
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
