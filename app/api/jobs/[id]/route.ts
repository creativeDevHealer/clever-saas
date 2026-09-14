import { NextResponse } from "next/server";

import { isVisibleAccountStatus } from "@/lib/account-visibility";
import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  createApiRequestContext,
  jsonError,
  logApiError,
} from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  MANDATORY_CRITERIA_TOTAL,
  countMandatoryCriteria,
  countJobCompletenessScore,
  normalizeNullableString,
  validateMandatoryCriteria,
} from "@/lib/job-posting";
import { recalculateJobMatches } from "@/lib/match-service";
import { getMatchThreshold } from "@/lib/matching";
import { getMatchNotificationThreshold } from "@/lib/platform-settings";
import { notify, notifyCandidatesOfNewJobMatches } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { recordJobView } from "@/lib/profile-views";
import { updateJobSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: Params) {
  const context = createApiRequestContext(_request, "/api/jobs/[id]");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  const { id } = await params;

  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: {
        applications: true,
        matches: true,
        employer: {
          select: {
            id: true,
            companyName: true,
            logoUrl: true,
            industry: true,
            website: true,
            companySize: true,
            hideCompanySize: true,
            companyDescription: true,
            companyAnonymous: true,
            user: {
              select: { fullName: true, status: true },
            },
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // A suspended, banned or deleted employer's jobs are hidden from
    // candidates — answer as if the job doesn't exist.
    if (auth.user.role === "CANDIDATE" && !isVisibleAccountStatus(job.employer.user.status)) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (
      auth.user.role === "EMPLOYER" &&
      auth.user.employer &&
      job.employerId !== auth.user.employer.id
    ) {
      return forbiddenResponse("Not allowed to access this job");
    }

    if (auth.user.role === "CANDIDATE" && auth.user.candidate) {
      const blocked = await prisma.employerCandidateJobRejection.findUnique({
        where: {
          employerId_candidateId_jobId: {
            employerId: job.employerId,
            candidateId: auth.user.candidate.id,
            jobId: job.id,
          },
        },
        select: { id: true },
      });
      if (blocked) {
        return NextResponse.json(
          { error: "You no longer have access to this job.", code: "JOB_ACCESS_REVOKED" },
          { status: 403 },
        );
      }
    }

    // Count the view for the admin marketplace-health lists (PRD §2.1,
    // §2.3). Placed after the access gates so blocked requests don't
    // count, and fire-and-forget so a counter failure never costs the
    // visitor the page. The owning employer's own views are excluded
    // inside recordJobView.
    void recordJobView({
      jobId: job.id,
      ownerEmployerId: job.employerId,
      viewerEmployerId: auth.user.employer?.id ?? null,
    });

    const isAnonymous =
      auth.user.role === "CANDIDATE" &&
      (job.adVisibility === "Anonymous" || job.employer.companyAnonymous === true);

    // Hydrate the candidate's "not relevant" flag + applied flag so the
    // details modal can show the toggle state + Apply button correctly on
    // open.
    let candidateNotRelevant = false;
    let candidateApplied = false;
    if (auth.user.role === "CANDIDATE" && auth.user.candidate) {
      const [marked, application] = await Promise.all([
        (prisma as any).candidateJobNotRelevant.findUnique({
          where: {
            candidateId_jobId: { candidateId: auth.user.candidate.id, jobId: job.id },
          },
          select: { id: true },
        }),
        prisma.application.findFirst({
          where: { candidateId: auth.user.candidate.id, jobId: job.id },
          select: { id: true },
        }),
      ]);
      candidateNotRelevant = Boolean(marked);
      candidateApplied = Boolean(application);
    }

    const jobResponse: any = {
      ...job,
      missingMandatoryCriteria: validateMandatoryCriteria(job).missing,
      completenessScore: countJobCompletenessScore(job),
      notRelevant: candidateNotRelevant,
      appliedByCurrentCandidate: candidateApplied,
    };
    // The account status was selected only for the visibility check above.
    jobResponse.employer = { ...job.employer, user: { fullName: job.employer.user.fullName } };

    // Strip salary fields from the candidate-facing payload when the
    // employer marked them hidden. The values stay in the DB and remain
    // available to the matching engine; they just never reach a
    // candidate's browser.
    if (auth.user.role === "CANDIDATE") {
      const jobAny = job as typeof job & {
        hideBaseSalary?: boolean | null;
        hideAverageTotalCompensation?: boolean | null;
      };
      if (jobAny.hideBaseSalary) jobResponse.baseSalary = null;
      if (jobAny.hideAverageTotalCompensation) jobResponse.averageTotalCompensation = null;
    }

    if (isAnonymous) {
      // Anonymous postings: strip identifying employer details. Industry
      // stays because it's a category, not a name, and helps candidates
      // judge fit.
      jobResponse.employer = {
        id: job.employer.id,
        companyName: null,
        logoUrl: null,
        industry: job.employer.industry,
        website: null,
        companySize: null,
        companyDescription: null,
        companyAnonymous: true,
        user: { fullName: null },
      };
    } else if (auth.user.role === "CANDIDATE") {
      // Non-anonymous posting viewed by a candidate: honour the
      // per-employer "hide company size" toggle. Other fields stay
      // visible. `hideCompanySize` itself is an internal flag — don't
      // leak it to the candidate payload.
      const employerSlice = jobResponse.employer as {
        companySize?: string | null;
        hideCompanySize?: boolean | null;
      };
      if (employerSlice.hideCompanySize) {
        employerSlice.companySize = null;
      }
      delete employerSlice.hideCompanySize;
    }

    return NextResponse.json({
      job: jobResponse,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]");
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

  const { id } = await params;
  const parsed = await parseBody(request, updateJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const existing = await prisma.jobPosting.findUnique({
      where: { id },
      select: {
        id: true,
        employerId: true,
        status: true,
        adVisibility: true,
        title: true,
        description: true,
        adDuration: true,
        requiredExperience: true,
        keyResponsibilities: true,
        minimumRequirements: true,
        jobRegion: true,
        workLocation: true,
        salesInteractionFormat: true,
        employmentScope: true,
        daysWorkingHoursRange: true,
        languagesRequired: true,
        employmentType: true,
        productsServicesSold: true,
        customerTypes: true,
        leadOrigin: true,
        averageTenureSalesReps: true,
        averageDealSize: true,
        baseSalary: true,
        averageTotalCompensation: true,
        maximumTotalCompensation: true,
        trainingProgramAvailable: true,
        trainingProgramDuration: true,
        salesDepartmentTenure: true,
        salesDepartmentSize: true,
        salesManagerTenure: true,
        companyTenure: true,
        salesMethodology: true,
        salesRepBenefitsPerks: true,
        kpisMeasurements: true,
        coachingRoutineCoachType: true,
        totalSalary: true,
      } as any,
    }) as {
      id: string;
      employerId: string;
      status: string;
      adVisibility: string | null;
      title: string;
      description: string | null;
      adDuration: number | null;
      requiredExperience: string | null;
      keyResponsibilities: string | null;
      minimumRequirements: string | null;
      jobRegion: string | null;
      workLocation: string | null;
      salesInteractionFormat: string | null;
      employmentScope: string | null;
      daysWorkingHoursRange: string | null;
      languagesRequired: string | null;
      employmentType: string | null;
      productsServicesSold: string | null;
      customerTypes: string | null;
      leadOrigin: string | null;
      averageTenureSalesReps: string | null;
      averageDealSize: number | null;
      baseSalary: number | null;
      averageTotalCompensation: number | null;
      maximumTotalCompensation: number | null;
      trainingProgramAvailable: string | null;
      trainingProgramDuration: string | null;
      salesDepartmentTenure: string | null;
      salesDepartmentSize: string | null;
      salesManagerTenure: string | null;
      companyTenure: string | null;
      salesMethodology: string | null;
      salesRepBenefitsPerks: string | null;
      kpisMeasurements: string | null;
      coachingRoutineCoachType: string | null;
      totalSalary: number | null;
    } | null;

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existing.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to edit this job");
    }

    const hasOwn = (key: keyof typeof parsed.data) =>
      Object.prototype.hasOwnProperty.call(parsed.data, key);

    const nextCriteria = {
      requiredExperience: hasOwn("requiredExperience")
        ? normalizeNullableString(parsed.data.requiredExperience)
        : existing.requiredExperience,
      jobRegion: hasOwn("jobRegion")
        ? normalizeNullableString(parsed.data.jobRegion)
        : existing.jobRegion,
      salesInteractionFormat: hasOwn("salesInteractionFormat")
        ? normalizeNullableString(parsed.data.salesInteractionFormat)
        : existing.salesInteractionFormat,
      employmentScope: hasOwn("employmentScope")
        ? normalizeNullableString(parsed.data.employmentScope)
        : existing.employmentScope,
      languagesRequired: hasOwn("languagesRequired")
        ? normalizeNullableString(parsed.data.languagesRequired)
        : existing.languagesRequired,
      employmentType: hasOwn("employmentType")
        ? normalizeNullableString(parsed.data.employmentType)
        : existing.employmentType,
      customerTypes: hasOwn("customerTypes")
        ? normalizeNullableString(parsed.data.customerTypes)
        : existing.customerTypes,
      leadOrigin: hasOwn("leadOrigin")
        ? normalizeNullableString(parsed.data.leadOrigin)
        : existing.leadOrigin,
      baseSalary: hasOwn("baseSalary")
        ? parsed.data.baseSalary ?? null
        : existing.baseSalary,
      averageTotalCompensation: hasOwn("averageTotalCompensation")
        ? parsed.data.averageTotalCompensation ?? null
        : existing.averageTotalCompensation,
      workLocation: hasOwn("workLocation")
        ? normalizeNullableString(parsed.data.workLocation)
        : existing.workLocation,
    };
    const nextAdVisibility = hasOwn("adVisibility")
      ? parsed.data.adVisibility ?? "Public"
      : existing.adVisibility;

    if (
      nextCriteria.baseSalary != null &&
      nextCriteria.averageTotalCompensation != null &&
      nextCriteria.averageTotalCompensation < nextCriteria.baseSalary
    ) {
      return jsonError(context, 400, "Average total compensation must be greater than or equal to base salary.");
    }

    const mandatoryCriteriaCount = countMandatoryCriteria(nextCriteria);
    const inferredStatus =
      existing.status === "DRAFT" || existing.status === "PENDING_PAYMENT"
        ? mandatoryCriteriaCount >= MANDATORY_CRITERIA_TOTAL
          ? "PENDING_PAYMENT"
          : "DRAFT"
        : existing.status;

    const requestedStatus = parsed.data.status as string | undefined;
    if (requestedStatus === "PENDING_PAYMENT" && mandatoryCriteriaCount < MANDATORY_CRITERIA_TOTAL) {
      return jsonError(
        context,
        400,
        `Cannot move to pending payment before all ${MANDATORY_CRITERIA_TOTAL} mandatory criteria are complete.`,
        { missingMandatoryCriteria: validateMandatoryCriteria(nextCriteria).missing },
      );
    }

    const updated = await prisma.jobPosting.update({
      where: { id },
      data: {
        ...(hasOwn("title")
          ? { title: parsed.data.title ? parsed.data.title.trim() : existing.title }
          : {}),
        ...(hasOwn("description")
          ? { description: normalizeNullableString(parsed.data.description) }
          : {}),
        ...(hasOwn("adVisibility") ? { adVisibility: parsed.data.adVisibility ?? "Public" } : {}),
        ...(hasOwn("adDuration") ? { adDuration: parsed.data.adDuration ?? null } : {}),
        ...(hasOwn("requiredExperience")
          ? { requiredExperience: normalizeNullableString(parsed.data.requiredExperience) }
          : {}),
        ...(hasOwn("keyResponsibilities")
          ? { keyResponsibilities: normalizeNullableString(parsed.data.keyResponsibilities) }
          : {}),
        ...(hasOwn("minimumRequirements")
          ? { minimumRequirements: normalizeNullableString(parsed.data.minimumRequirements) }
          : {}),
        ...(hasOwn("jobRegion")
          ? { jobRegion: normalizeNullableString(parsed.data.jobRegion) }
          : {}),
        ...(hasOwn("workLocation")
          ? { workLocation: normalizeNullableString(parsed.data.workLocation) }
          : {}),
        ...(hasOwn("salesInteractionFormat")
          ? { salesInteractionFormat: normalizeNullableString(parsed.data.salesInteractionFormat) }
          : {}),
        ...(hasOwn("employmentScope")
          ? { employmentScope: normalizeNullableString(parsed.data.employmentScope) }
          : {}),
        ...(hasOwn("daysWorkingHoursRange")
          ? { daysWorkingHoursRange: normalizeNullableString(parsed.data.daysWorkingHoursRange) }
          : {}),
        ...(hasOwn("languagesRequired")
          ? { languagesRequired: normalizeNullableString(parsed.data.languagesRequired) }
          : {}),
        ...(hasOwn("employmentType")
          ? { employmentType: normalizeNullableString(parsed.data.employmentType) }
          : {}),
        ...(hasOwn("productsServicesSold")
          ? { productsServicesSold: normalizeNullableString(parsed.data.productsServicesSold) }
          : {}),
        ...(hasOwn("customerTypes")
          ? { customerTypes: normalizeNullableString(parsed.data.customerTypes) }
          : {}),
        ...(hasOwn("leadOrigin")
          ? { leadOrigin: normalizeNullableString(parsed.data.leadOrigin) }
          : {}),
        ...(hasOwn("averageTenureSalesReps")
          ? { averageTenureSalesReps: normalizeNullableString(parsed.data.averageTenureSalesReps) }
          : {}),
        ...(hasOwn("averageDealSize")
          ? { averageDealSize: parsed.data.averageDealSize ?? null }
          : {}),
        ...(hasOwn("baseSalary")
          ? { baseSalary: parsed.data.baseSalary ?? null }
          : {}),
        ...(hasOwn("averageTotalCompensation")
          ? { averageTotalCompensation: parsed.data.averageTotalCompensation ?? null }
          : {}),
        ...(hasOwn("maximumTotalCompensation")
          ? { maximumTotalCompensation: parsed.data.maximumTotalCompensation ?? null }
          : {}),
        ...(hasOwn("hideBaseSalary")
          ? { hideBaseSalary: parsed.data.hideBaseSalary ?? false }
          : {}),
        ...(hasOwn("hideAverageTotalCompensation")
          ? { hideAverageTotalCompensation: parsed.data.hideAverageTotalCompensation ?? false }
          : {}),
        ...(hasOwn("trainingProgramAvailable")
          ? { trainingProgramAvailable: normalizeNullableString(parsed.data.trainingProgramAvailable) }
          : {}),
        ...(hasOwn("trainingProgramDuration")
          ? { trainingProgramDuration: normalizeNullableString(parsed.data.trainingProgramDuration) }
          : {}),
        ...(hasOwn("salesDepartmentTenure")
          ? { salesDepartmentTenure: normalizeNullableString(parsed.data.salesDepartmentTenure) }
          : {}),
        ...(hasOwn("salesDepartmentSize")
          ? { salesDepartmentSize: normalizeNullableString(parsed.data.salesDepartmentSize) }
          : {}),
        ...(hasOwn("salesManagerTenure")
          ? { salesManagerTenure: normalizeNullableString(parsed.data.salesManagerTenure) }
          : {}),
        ...(hasOwn("companyTenure")
          ? { companyTenure: normalizeNullableString(parsed.data.companyTenure) }
          : {}),
        ...(hasOwn("salesMethodology")
          ? { salesMethodology: normalizeNullableString(parsed.data.salesMethodology) }
          : {}),
        ...(hasOwn("salesRepBenefitsPerks")
          ? { salesRepBenefitsPerks: normalizeNullableString(parsed.data.salesRepBenefitsPerks) }
          : {}),
        ...(hasOwn("kpisMeasurements")
          ? { kpisMeasurements: normalizeNullableString(parsed.data.kpisMeasurements) }
          : {}),
        ...(hasOwn("coachingRoutineCoachType")
          ? { coachingRoutineCoachType: normalizeNullableString(parsed.data.coachingRoutineCoachType) }
          : {}),
        ...(hasOwn("totalSalary")
          ? { totalSalary: parsed.data.totalSalary ?? null }
          : {}),
        ...(hasOwn("editorMode")
          ? { editorMode: parsed.data.editorMode ?? null }
          : {}),
        mandatoryCriteriaCount,
        status: (requestedStatus === "DRAFT"
          ? "DRAFT"
          : (requestedStatus ?? inferredStatus)) as "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED",
      },
    });

    const newlyMatchedCandidateIds = await recalculateJobMatches(prisma, updated.id);

    // PRD §1.1 — an edit to an already-live job can push a candidate over
    // the match threshold. The DRAFT→LIVE block below notifies all matches
    // on (re)publish; here we cover the LIVE→LIVE case (e.g. criteria edit)
    // by notifying only the candidates who newly crossed the threshold.
    if (
      existing.status === "LIVE" &&
      updated.status === "LIVE" &&
      newlyMatchedCandidateIds.length
    ) {
      await notifyCandidatesOfNewJobMatches(updated.id, newlyMatchedCandidateIds).catch(
        (err) => logApiError(context, err, { phase: "live-edit-match-notify" }),
      );
    }

    if (existing.status !== updated.status || existing.title !== updated.title || existing.adVisibility !== nextAdVisibility) {
      const employerSlice = await prisma.employerProfile.findUnique({
        where: { id: updated.employerId },
        select: { companyName: true, companyAnonymous: true },
      });
      const anonymous =
        updated.adVisibility === "Anonymous" || employerSlice?.companyAnonymous;
      const companyLabel = anonymous ? "" : employerSlice?.companyName ?? "";

      if (updated.status === "LIVE" && existing.status !== "LIVE") {
        // Admin-configurable notification threshold (PRD §10.2), floored
        // by the engine's own match cutoff — see the publish route.
        const threshold = Math.max(
          getMatchThreshold(),
          await getMatchNotificationThreshold(),
        );
        const candidateMatches = await prisma.candidateJobMatch.findMany({
          where: {
            jobId: updated.id,
            scorePercent: { gte: threshold },
          },
          include: { candidate: { select: { userId: true } } },
          take: 200,
        });

        await Promise.allSettled(
          candidateMatches.map((match) =>
            notify(match.candidate.userId, {
              type: "MATCH_UPDATE_CANDIDATE",
              title: "יש לך התאמה חדשה",
              body: `משרה חדשה פורסמה: "${updated.title}"`,
              jobId: updated.id,
              data: {
                jobTitle: updated.title,
                companyLabel,
                matchPercent: match.scorePercent,
              },
            }),
          ),
        );
      }

      if (updated.status === "EXPIRED" && existing.status !== "EXPIRED") {
        const applicantUsers = await prisma.application.findMany({
          where: { jobId: updated.id },
          select: { candidateUserId: true },
          distinct: ["candidateUserId"],
        });

        await Promise.allSettled(
          applicantUsers.map((applicant) =>
            notify(applicant.candidateUserId, {
              type: "EXPIRY",
              title: "המשרה הסתיימה",
              body: `המשרה "${updated.title}" כבר לא מקבלת מועמדויות.`,
              jobId: updated.id,
            }),
          ),
        );
      }

      if (
        existing.status === "LIVE" &&
        updated.status === "LIVE" &&
        (existing.title !== updated.title || existing.adVisibility !== nextAdVisibility)
      ) {
        const applicantUsers = await prisma.application.findMany({
          where: { jobId: updated.id },
          select: { candidateUserId: true },
          distinct: ["candidateUserId"],
        });

        await Promise.allSettled(
          applicantUsers.map((applicant) =>
            notify(applicant.candidateUserId, {
              type: "MESSAGE",
              title: "משרה שהגשת אליה עודכנה",
              body: `המשרה "${updated.title}" עודכנה על ידי המעסיק.`,
              jobId: updated.id,
            }),
          ),
        );
      }
    }

    return NextResponse.json({
      job: updated,
      missingMandatoryCriteria: validateMandatoryCriteria(nextCriteria).missing,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const context = createApiRequestContext(_request, "/api/jobs/[id]");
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

  const { id } = await params;

  try {
    const existing = await prisma.jobPosting.findUnique({
      where: { id },
      select: { employerId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existing.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to delete this job");
    }

    await prisma.jobPosting.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
