import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  applyEmployerPrivacyToUserFields,
  redactCurrentEmployerCompanyName,
  redactEmailForEmployer,
  redactPhoneForEmployer,
} from "@/lib/employer-candidate-privacy";
import { prisma } from "@/lib/prisma";

type Params = {
  params: Promise<{ id: string }>;
};

type EmploymentHistoryRow = {
  id: string;
  candidateId: string;
  startMonth: number;
  startYear: number;
  endMonth: number | null;
  endYear: number | null;
  isCurrent: boolean;
  companyName: string;
  companySells: string;
  averageDealSize: string;
  leadOrigin: string;
  customerTypes: string;
  salesInteractionFormat: string;
  roleTitle: string;
  createdAt: Date;
  updatedAt: Date;
};

export const runtime = "nodejs";

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/employer/candidates/[id]");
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
            communicationScore: true,
            processDisciplineScore: true,
            learningAgilityScore: true,
            empathyScore: true,
            assertivenessScore: true,
          },
        },
      },
    });

    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }

    const privacyRestricted = Boolean(
      (candidate as { currentEmployerAnonymous?: boolean }).currentEmployerAnonymous,
    );

    const visibleNames = applyEmployerPrivacyToUserFields(
      {
        fullName: candidate.user.fullName,
        firstName: candidate.user.firstName,
        lastName: candidate.user.lastName,
      },
      privacyRestricted,
    );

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

    const employerMessage = await prisma.message.findFirst({
      where: {
        senderId: auth.user.id,
        conversation: {
          employerId: auth.user.employer.id,
          candidateId: candidate.id,
        },
      },
      select: { id: true },
    });
    const hasConversation = employerMessage != null;

    const rejectionRows = await prisma.employerCandidateJobRejection.findMany({
      where: {
        employerId: auth.user.employer.id,
        candidateId: candidate.id,
      },
      select: { jobId: true },
    });
    const rejectedJobIds = rejectionRows.map((r: { jobId: string }) => r.jobId);

    return NextResponse.json({
      candidate: {
        id: candidate.id,
        fullName: visibleNames.fullName,
        firstName: visibleNames.firstName,
        lastName: visibleNames.lastName,
        email: redactEmailForEmployer(candidate.user.email, privacyRestricted),
        phone: redactPhoneForEmployer(candidate.user.phone, privacyRestricted),
        agentType: candidate.agentType,
        availability: candidate.availability,
        leadTypes: candidate.leadTypes,
        baseSalaryExpectation: candidate.baseSalaryExpectation,
        totalSalaryExpectation: candidate.totalSalaryExpectation,
        residenceCity: candidate.residenceCity,
        jobRegion: candidate.jobRegion,
        employmentType: candidate.employmentType,
        employmentScope: candidate.employmentScope,
        languages: candidate.languages,
        profilePictureUrl: privacyRestricted ? null : (candidate.profilePictureUrl ?? null),
        resumeUrl: candidate.resumeUrl,
        coverLetterUrl: candidate.coverLetterUrl,
        introVideoUrl: candidate.introVideoUrl,
        salesCallRecordingUrl: candidate.salesCallRecordingUrl,
        otherFileUrl: candidate.otherFileUrl,
        about: candidate.about,
        achievements: candidate.achievements,
        assessmentStatus: candidate.assessmentStatus,
        educationInstitution: candidate.educationInstitution,
        educationProgram: candidate.educationProgram,
        educationStartYear: candidate.educationStartYear,
        educationEndYear: candidate.educationEndYear,
        certificationIssuer: candidate.certificationIssuer,
        certificationName: candidate.certificationName,
        certificationStartYear: candidate.certificationStartYear,
        certificationEndYear: candidate.certificationEndYear,
        employmentHistory: candidate.employmentHistory.map((entry: EmploymentHistoryRow) => ({
          ...entry,
          companyName: redactCurrentEmployerCompanyName(
            entry.companyName,
            entry.isCurrent,
            privacyRestricted,
          ),
        })),
        assessment: candidate.assessment,
        fitPercent: match?.scorePercent ?? 0,
        applicationNote: application?.note ?? null,
        appliedFor: application?.job.title ?? null,
        professionalSalesBlueBadge: candidate.assessmentStatus === "PASSED",
        hasConversation,
        rejectedJobIds,
      },
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
