import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  buildEmployerMaskedIdentity,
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
    const jobIdParam = new URL(request.url).searchParams.get("jobId")?.trim() ?? "";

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

    const currentEmployerAnonymous = Boolean(
      (candidate as { currentEmployerAnonymous?: boolean }).currentEmployerAnonymous,
    );

    const [
      applicationForContext,
      match,
      employerMessage,
      rejectionRows,
      invitationForJob,
      notRelevantForJob,
    ] = await Promise.all([
      jobIdParam
        ? prisma.application.findFirst({
          where: {
            candidateId: candidate.id,
            employerId: auth.user.employer.id,
            jobId: jobIdParam,
          },
          include: {
            job: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        })
        : Promise.resolve(null),
      jobIdParam
        ? prisma.candidateJobMatch.findUnique({
          where: {
            candidateId_jobId: {
              candidateId: candidate.id,
              jobId: jobIdParam,
            },
          },
        })
        : Promise.resolve(null),
      prisma.message.findFirst({
        where: {
          senderId: auth.user.id,
          conversation: {
            employerId: auth.user.employer.id,
            candidateId: candidate.id,
          },
        },
        select: { id: true },
      }),
      prisma.employerCandidateJobRejection.findMany({
        where: {
          employerId: auth.user.employer.id,
          candidateId: candidate.id,
        },
        select: { jobId: true },
      }),
      jobIdParam
        ? (prisma as any).invitation.findUnique({
          where: {
            employerId_candidateId_jobId: {
              employerId: auth.user.employer.id,
              candidateId: candidate.id,
              jobId: jobIdParam,
            },
          },
          select: { id: true },
        })
        : Promise.resolve(null),
      jobIdParam
        ? (prisma as any).employerCandidateNotRelevant.findUnique({
          where: {
            employerId_candidateId_jobId: {
              employerId: auth.user.employer.id,
              candidateId: candidate.id,
              jobId: jobIdParam,
            },
          },
          select: { id: true },
        })
        : Promise.resolve(null),
    ]);

    const candidateOptedInToDatabase = Boolean(
      (candidate as { databaseOptIn?: boolean }).databaseOptIn,
    );
    const employerHasActiveSubscription = Boolean(
      auth.user.employer.subscription?.active,
    );
    const identityRevealed =
      applicationForContext != null ||
      (employerHasActiveSubscription && candidateOptedInToDatabase);

    const userSlice = {
      fullName: candidate.user.fullName,
      firstName: candidate.user.firstName,
      lastName: candidate.user.lastName,
    };

    const visibleNames = identityRevealed
      ? {
        fullName: candidate.user.fullName,
        firstName: candidate.user.firstName ?? null,
        lastName: candidate.user.lastName ?? null,
      }
      : buildEmployerMaskedIdentity(userSlice);

    const hasConversation = employerMessage != null;
    const rejectedJobIds = rejectionRows.map((r: { jobId: string }) => r.jobId);

    return NextResponse.json({
      candidate: {
        id: candidate.id,
        fullName: visibleNames.fullName,
        firstName: visibleNames.firstName,
        lastName: visibleNames.lastName,
        email: redactEmailForEmployer(candidate.user.email, !identityRevealed),
        phone: redactPhoneForEmployer(candidate.user.phone, !identityRevealed),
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
        profilePictureUrl: candidate.profilePictureUrl ?? null,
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
            currentEmployerAnonymous,
          ),
        })),
        assessment: candidate.assessment,
        fitPercent: match?.scorePercent ?? 0,
        applicationNote: applicationForContext?.note ?? null,
        appliedFor: applicationForContext?.job.title ?? null,
        // Echo the raw Application so the UI can differentiate applied vs.
        // not-applied context (enables post-application behaviour on a
        // Recommendations card per 16/04 addendum).
        applicationForContext: applicationForContext
          ? { id: applicationForContext.id, jobId: applicationForContext.jobId, jobTitle: applicationForContext.job.title }
          : null,
        // Per-job invite and not-relevant markers, used by the profile
        // modal to show "Invitation sent" and toggle the Not Relevant
        // button label.
        invitedForJob: Boolean(invitationForJob),
        notRelevantForJob: Boolean(notRelevantForJob),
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
