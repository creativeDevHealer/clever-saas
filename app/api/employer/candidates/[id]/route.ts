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
import { getNationalAverages } from "@/lib/assessment-benchmark";
import { prisma } from "@/lib/prisma";
import { recordCandidateProfileView } from "@/lib/profile-views";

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
      nationalAverages,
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
      getNationalAverages(prisma),
    ]);

    const candidateOptedInToDatabase = Boolean(
      (candidate as { databaseOptIn?: boolean }).databaseOptIn,
    );
    const employerHasActiveSubscription = Boolean(
      auth.user.employer.subscription?.active,
    );

    // System Recommendations (per-job matched candidates) are part of
    // the standard job-posting flow, so an employer can always view
    // candidates that the matcher scored against any of their own
    // jobs — even without the candidate-DB subscription. Identity
    // stays masked though; full unmask still requires either an
    // application OR (active sub AND opted-in candidate).
    const matchedToOwnJob = await prisma.candidateJobMatch.findFirst({
      where: {
        candidateId: candidate.id,
        job: { employerId: auth.user.employer.id },
      },
      select: { id: true },
    });

    // Hard gate: allow access when (a) the candidate applied to one
    // of the employer's jobs, (b) the candidate is matched to any of
    // the employer's jobs (System Recommendations), or (c) the
    // employer has an active candidate-DB subscription AND the
    // candidate is opted-in. Otherwise 402 → paywall.
    if (
      !applicationForContext &&
      !matchedToOwnJob &&
      !(employerHasActiveSubscription && candidateOptedInToDatabase)
    ) {
      return NextResponse.json(
        { error: "Active subscription required for candidate database access" },
        { status: 402 },
      );
    }
    // PRD §2.1: paid subscribers see full identity for opted-in
    // candidates. Identity is also revealed when the candidate has
    // applied to one of the employer's jobs (always free).
    //
    // BUT — when the request carries a `jobId`, the employer is
    // viewing the candidate in the context of a specific job (System
    // Recommendations / per-job pipeline). In that mode, identity is
    // ONLY revealed if the candidate actually applied to that job;
    // subscription-based unmask is reserved for the standalone
    // Candidate Database Search (no `jobId`) so the matched preview
    // stays anonymous until the candidate opts in by applying.
    const inJobContext = Boolean(jobIdParam);
    const identityRevealed = inJobContext
      ? applicationForContext != null
      : applicationForContext != null ||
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

    // Record the view for the admin marketplace-health lists (PRD §2.2,
    // §2.3). Deliberately placed after the access gate so blocked 402
    // requests don't count, and fire-and-forget so a counter failure can
    // never keep the employer from seeing the profile.
    void recordCandidateProfileView({
      employerId: auth.user.employer.id,
      candidateId: candidate.id,
    });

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
        // Intro videos identify the candidate by face/voice. Only expose
        // them when identity is revealed — i.e. the candidate applied (in
        // both System Recommendations and Database Search contexts) or, in
        // standalone Database Search, the employer has an active sub and
        // the candidate has opted in. Anonymous/masked candidates have
        // their video withheld so a Recommendations preview can't doxx them.
        //
        // Exception: the candidate can opt in (via their profile) to
        // having the intro video visible in the pre-application stage
        // too. When `introVideoVisibleBeforeApply` is true we honour the
        // opt-in regardless of the identity gate.
        introVideoUrl:
          identityRevealed ||
          (candidate as { introVideoVisibleBeforeApply?: boolean }).introVideoVisibleBeforeApply
            ? candidate.introVideoUrl
            : null,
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
        assessmentNationalAverages: nationalAverages,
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
