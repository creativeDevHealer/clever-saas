import { NextResponse } from "next/server";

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
import { prisma } from "@/lib/prisma";
import { createJobSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/jobs");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    if (auth.user.role === "CANDIDATE") {
      if (!auth.user.candidate) {
        return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
      }

      const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
      const salesInteractionFormat = searchParams.get("salesInteractionFormat")?.trim() ?? "";
      const employmentType = searchParams.get("employmentType")?.trim() ?? "";
      const jobRegion = searchParams.get("jobRegion")?.trim() ?? "";
      const languagesRequired = searchParams.get("languagesRequired")?.trim() ?? "";
      const employmentScope = searchParams.get("employmentScope")?.trim() ?? "";
      const leadOrigin = searchParams.get("leadOrigin")?.trim() ?? "";
      const requiredExperience = searchParams.get("requiredExperience")?.trim() ?? "";
      const customerTypes = searchParams.get("customerTypes")?.trim() ?? "";
      const workLocation = searchParams.get("workLocation")?.trim() ?? "";
      const minSalary = Number(searchParams.get("minSalary") ?? "");
      const maxSalary = Number(searchParams.get("maxSalary") ?? "");

      const [jobs, rejectedForCandidate, notRelevantForCandidate] = await Promise.all([
        prisma.jobPosting.findMany({
          where: {
            status: "LIVE",
            AND: [
              q
                ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { description: { contains: q, mode: "insensitive" } },
                    { jobRegion: { contains: q, mode: "insensitive" } },
                    { workLocation: { contains: q, mode: "insensitive" } },
                  ],
                }
                : {},
              salesInteractionFormat
                ? { salesInteractionFormat: { contains: salesInteractionFormat, mode: "insensitive" } }
                : {},
              employmentType
                ? { employmentType: { contains: employmentType, mode: "insensitive" } }
                : {},
              jobRegion
                ? { jobRegion: { contains: jobRegion, mode: "insensitive" } }
                : {},
              languagesRequired
                ? { languagesRequired: { contains: languagesRequired, mode: "insensitive" } }
                : {},
              employmentScope
                ? { employmentScope: { contains: employmentScope, mode: "insensitive" } }
                : {},
              leadOrigin
                ? { leadOrigin: { contains: leadOrigin, mode: "insensitive" } }
                : {},
              requiredExperience
                ? { requiredExperience: { contains: requiredExperience, mode: "insensitive" } }
                : {},
              customerTypes
                ? { customerTypes: { contains: customerTypes, mode: "insensitive" } }
                : {},
              workLocation
                ? { workLocation: { contains: workLocation, mode: "insensitive" } }
                : {},
              Number.isFinite(minSalary) && minSalary > 0
                ? {
                  OR: [
                    { baseSalary: { gte: Math.round(minSalary) } },
                    { averageTotalCompensation: { gte: Math.round(minSalary) } },
                  ],
                }
                : {},
              Number.isFinite(maxSalary) && maxSalary > 0
                ? {
                  OR: [
                    { baseSalary: { lte: Math.round(maxSalary) } },
                    { averageTotalCompensation: { lte: Math.round(maxSalary) } },
                  ],
                }
                : {},
            ],
          },
          include: {
            matches: {
              where: { candidateId: auth.user.candidate.id },
              take: 1,
            },
            applications: {
              where: { candidateId: auth.user.candidate.id },
              take: 1,
            },
            employer: {
              include: {
                user: {
                  select: { fullName: true },
                },
              },
            },
          },
        }),
        prisma.employerCandidateJobRejection.findMany({
          where: { candidateId: auth.user.candidate.id },
          select: { jobId: true },
        }),
        (prisma as any).candidateJobNotRelevant.findMany({
          where: { candidateId: auth.user.candidate.id },
          select: { jobId: true },
        }),
      ]);
      const rejectedJobIdSet = new Set(
        rejectedForCandidate.map((r: { jobId: string }) => r.jobId),
      );
      const notRelevantJobIdSet = new Set(
        (notRelevantForCandidate as Array<{ jobId: string }>).map((r) => r.jobId),
      );

      type CandidateJobItem = (typeof jobs)[number];
      const mapped = jobs
        .filter((job: CandidateJobItem) => !rejectedJobIdSet.has(job.id))
        .map((job: CandidateJobItem) => {
          const anonymousEmployer =
            job.adVisibility === "Anonymous" || job.employer.companyAnonymous === true;
          // Per PRD: even if the salary value is set, it must not surface
          // to candidates when the corresponding hide flag is on. Filter
          // happens in the API response (not just the modal) so the cards
          // in the jobs list also respect the toggle.
          const jobAny = job as typeof job & {
            hideBaseSalary?: boolean | null;
            hideAverageTotalCompensation?: boolean | null;
          };
          return {
            id: job.id,
            title: job.title,
            iconUrl: anonymousEmployer ? null : (job.employer?.logoUrl ?? null),
            description: job.description,
            adVisibility: job.adVisibility,
            jobRegion: job.jobRegion,
            workLocation: job.workLocation,
            salesInteractionFormat: job.salesInteractionFormat,
            employmentType: job.employmentType,
            employmentScope: job.employmentScope,
            baseSalary: jobAny.hideBaseSalary ? null : job.baseSalary,
            averageTotalCompensation: jobAny.hideAverageTotalCompensation
              ? null
              : job.averageTotalCompensation,
            languagesRequired: job.languagesRequired,
            employerId: job.employerId,
            employerName: anonymousEmployer
              ? ""
              : job.employer.companyName ?? job.employer.user.fullName,
            anonymousEmployer,
            scorePercent: job.matches[0]?.scorePercent ?? 0,
            publishedAt: job.publishedAt,
            expiresAt: job.expiresAt,
            adDuration: (job as { adDuration?: number | null }).adDuration ?? null,
            applied: Boolean(job.applications[0]),
            notRelevant: notRelevantJobIdSet.has(job.id),
          };
        })
        // Sort by notRelevant (not-relevant jobs to the bottom) THEN by
        // match score descending within each group. Per PRD: "Job is
        // labelled visually and moves to the bottom of recommendations".
        .sort(
          (
            a: { scorePercent: number; notRelevant: boolean },
            b: { scorePercent: number; notRelevant: boolean },
          ) => {
            const nr = (a.notRelevant ? 1 : 0) - (b.notRelevant ? 1 : 0);
            if (nr !== 0) return nr;
            return b.scorePercent - a.scorePercent;
          },
        );

      return NextResponse.json({ jobs: mapped });
    }

    if (auth.user.role === "EMPLOYER") {
      if (!auth.user.employer) {
        return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
      }

      const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
      const statusParam = searchParams.get("status")?.trim() ?? "";
      const validStatuses: readonly ["DRAFT", "PENDING_PAYMENT", "LIVE", "CLOSED", "EXPIRED"] = ["DRAFT", "PENDING_PAYMENT", "LIVE", "CLOSED", "EXPIRED"];
      const status: "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED" | undefined =
        validStatuses.includes(statusParam as "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED")
          ? (statusParam as "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED")
          : undefined;
      const salesInteractionFormat = searchParams.get("salesInteractionFormat") ?? "";

      const jobs = await prisma.jobPosting.findMany({
        where: {
          employerId: auth.user.employer.id,
          ...(status !== undefined ? { status } : {}),
          salesInteractionFormat: salesInteractionFormat || undefined,
          OR: q
            ? [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { jobRegion: { contains: q, mode: "insensitive" } },
            ]
            : undefined,
        },
        include: {
          _count: { select: { applications: true } },
          employer: { select: { logoUrl: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      const jobIds = jobs.map((j) => j.id);
      const matchAverages = jobIds.length
        ? await prisma.candidateJobMatch.groupBy({
          by: ["jobId"],
          where: { jobId: { in: jobIds } },
          _avg: { scorePercent: true },
        })
        : [];
      const avgByJobId = new Map<string, number>(
        matchAverages.map((m) => [m.jobId, Math.round(m._avg.scorePercent ?? 0)]),
      );

      type JobWithRelations = (typeof jobs)[number];
      return NextResponse.json({
        jobs: jobs.map((job: JobWithRelations) => {
          const criteria = validateMandatoryCriteria(job);
          return {
            ...job,
            applicantsCount: job._count.applications,
            averageMatch: avgByJobId.get(job.id) ?? 0,
            mandatoryCriteriaCount:
              criteria.missing.length === 0
                ? MANDATORY_CRITERIA_TOTAL
                : MANDATORY_CRITERIA_TOTAL - criteria.missing.length,
            completenessScore: countJobCompletenessScore(job),
            missingMandatoryCriteria: criteria.missing,
          };
        }),
      });
    }

    return NextResponse.json({ jobs: [] });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/jobs");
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

  const parsed = await parseBody(request, createJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    if (
      parsed.data.baseSalary != null &&
      parsed.data.averageTotalCompensation != null &&
      parsed.data.averageTotalCompensation < parsed.data.baseSalary
    ) {
      return jsonError(context, 400, "Average total compensation must be greater than or equal to base salary.");
    }

    const criteriaData = {
      requiredExperience: normalizeNullableString(parsed.data.requiredExperience),
      jobRegion: normalizeNullableString(parsed.data.jobRegion),
      salesInteractionFormat: normalizeNullableString(parsed.data.salesInteractionFormat),
      employmentScope: normalizeNullableString(parsed.data.employmentScope),
      languagesRequired: normalizeNullableString(parsed.data.languagesRequired),
      employmentType: normalizeNullableString(parsed.data.employmentType),
      customerTypes: normalizeNullableString(parsed.data.customerTypes),
      leadOrigin: normalizeNullableString(parsed.data.leadOrigin),
      baseSalary: parsed.data.baseSalary ?? null,
      averageTotalCompensation: parsed.data.averageTotalCompensation ?? null,
      workLocation: normalizeNullableString(parsed.data.workLocation),
    };

    const mandatoryCriteriaCount = countMandatoryCriteria(criteriaData);

    const finalStatus: "DRAFT" | "PENDING_PAYMENT" = parsed.data.status === "DRAFT"
      ? "DRAFT"
      : (mandatoryCriteriaCount >= MANDATORY_CRITERIA_TOTAL ? "PENDING_PAYMENT" : "DRAFT");

    const createData = {
      employerId: auth.user.employer.id,
      title: parsed.data.title.trim(),
      description: normalizeNullableString(parsed.data.description),
      adVisibility: parsed.data.adVisibility ?? "Public",
      adDuration: parsed.data.adDuration ?? null,
      requiredExperience: normalizeNullableString(parsed.data.requiredExperience),
      keyResponsibilities: normalizeNullableString(parsed.data.keyResponsibilities),
      minimumRequirements: normalizeNullableString(parsed.data.minimumRequirements),
      jobRegion: normalizeNullableString(parsed.data.jobRegion),
      workLocation: normalizeNullableString(parsed.data.workLocation),
      salesInteractionFormat: normalizeNullableString(parsed.data.salesInteractionFormat),
      employmentScope: normalizeNullableString(parsed.data.employmentScope),
      daysWorkingHoursRange: normalizeNullableString(parsed.data.daysWorkingHoursRange),
      languagesRequired: normalizeNullableString(parsed.data.languagesRequired),
      employmentType: normalizeNullableString(parsed.data.employmentType),
      productsServicesSold: normalizeNullableString(parsed.data.productsServicesSold),
      customerTypes: normalizeNullableString(parsed.data.customerTypes),
      leadOrigin: normalizeNullableString(parsed.data.leadOrigin),
      averageTenureSalesReps: normalizeNullableString(parsed.data.averageTenureSalesReps),
      averageDealSize: parsed.data.averageDealSize ?? null,
      baseSalary: parsed.data.baseSalary ?? null,
      averageTotalCompensation: parsed.data.averageTotalCompensation ?? null,
      maximumTotalCompensation: parsed.data.maximumTotalCompensation ?? null,
      hideBaseSalary: parsed.data.hideBaseSalary ?? false,
      hideAverageTotalCompensation: parsed.data.hideAverageTotalCompensation ?? false,
      trainingProgramAvailable: normalizeNullableString(parsed.data.trainingProgramAvailable),
      trainingProgramDuration: normalizeNullableString(parsed.data.trainingProgramDuration),
      salesDepartmentTenure: normalizeNullableString(parsed.data.salesDepartmentTenure),
      salesDepartmentSize: normalizeNullableString(parsed.data.salesDepartmentSize),
      salesManagerTenure: normalizeNullableString(parsed.data.salesManagerTenure),
      companyTenure: normalizeNullableString(parsed.data.companyTenure),
      salesMethodology: normalizeNullableString(parsed.data.salesMethodology),
      salesRepBenefitsPerks: normalizeNullableString(parsed.data.salesRepBenefitsPerks),
      kpisMeasurements: normalizeNullableString(parsed.data.kpisMeasurements),
      coachingRoutineCoachType: normalizeNullableString(parsed.data.coachingRoutineCoachType),
      totalSalary: parsed.data.totalSalary ?? null,
      mandatoryCriteriaCount,
      status: finalStatus,
      editorMode: parsed.data.editorMode ?? null,
    };
    // iconUrl was removed from schema; strip if present (e.g. stale client/cache)
    delete (createData as Record<string, unknown>).iconUrl;

    const created = await prisma.jobPosting.create({
      data: createData,
    });

    return NextResponse.json(
      {
        job: created,
        missingMandatoryCriteria: validateMandatoryCriteria(criteriaData).missing,
      },
      { status: 201 },
    );
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
