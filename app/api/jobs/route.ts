import { NextResponse, after } from "next/server";

import { visibleEmployerJobWhere } from "@/lib/account-visibility";
import type { ApplyReminderSummary } from "@/lib/apply-reminder-rules";
import { getApplyReminderSummariesForEmployer } from "@/lib/apply-reminders";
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
import {
  CANDIDATE_COMPLETENESS_SELECT,
  isCandidateProfileComplete,
  selectPreviewJobs,
} from "@/lib/candidate-job-preview";
import { prisma } from "@/lib/prisma";
import { createJobSchema } from "@/lib/validators";

export const runtime = "nodejs";

const LAST_ACTIVE_TOUCH_INTERVAL_MS = 10 * 60 * 1000;

// Per-instance memo of the last lastActiveAt write per user. Survives HMR
// in dev; in production each server instance keeps its own (the DB-side
// condition below dedupes across instances).
const globalForTouch = globalThis as unknown as {
  __cleverLastActiveTouch?: Map<string, number>;
};
const lastActiveTouches: Map<string, number> =
  globalForTouch.__cleverLastActiveTouch ?? new Map<string, number>();
globalForTouch.__cleverLastActiveTouch = lastActiveTouches;

function touchLastActive(userId: string) {
  const now = Date.now();
  const last = lastActiveTouches.get(userId);
  if (last !== undefined && now - last < LAST_ACTIVE_TOUCH_INTERVAL_MS) return;
  lastActiveTouches.set(userId, now);
  // Bound the memo so a long-lived instance can't grow it forever.
  if (lastActiveTouches.size > 5000) {
    for (const [id, at] of lastActiveTouches) {
      if (now - at >= LAST_ACTIVE_TOUCH_INTERVAL_MS) lastActiveTouches.delete(id);
    }
  }
  const cutoff = new Date(now - LAST_ACTIVE_TOUCH_INTERVAL_MS);
  void prisma.user
    .updateMany({
      where: {
        id: userId,
        OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: cutoff } }],
      },
      data: { lastActiveAt: new Date(now) },
    })
    .catch(() => {
      /* non-critical — don't fail the jobs request over a touch */
      lastActiveTouches.delete(userId);
    });
}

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

      // Record platform activity. The jobs feed is the candidate's home
      // screen, so loading it is a reliable "the candidate is active"
      // signal that feeds the employer dashboard's active-candidate
      // metric. Fire-and-forget so it never delays the response, and
      // throttled: the metric has month granularity, so one write per
      // LAST_ACTIVE_TOUCH_INTERVAL_MS per user is plenty.
      touchLastActive(auth.user.id);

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

      const [jobs, rejectedForCandidate, notRelevantForCandidate, candidateProfile] = await Promise.all([
        prisma.jobPosting.findMany({
          where: {
            status: "LIVE",
            // Exclude jobs whose ad window has already lapsed even if no
            // employer dashboard load has flipped them to EXPIRED yet
            // (status reconcile only runs on the employer side). A null
            // expiresAt means "no expiry set" and stays visible.
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            // Suspended / banned / deleted employers' jobs stay hidden.
            ...visibleEmployerJobWhere,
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
        prisma.candidateProfile.findUnique({
          where: { id: auth.user.candidate.id },
          select: CANDIDATE_COMPLETENESS_SELECT,
        }),
      ]);
      const rejectedJobIdSet = new Set(
        rejectedForCandidate.map((r: { jobId: string }) => r.jobId),
      );
      const notRelevantJobIdSet = new Set(
        (notRelevantForCandidate as Array<{ jobId: string }>).map((r) => r.jobId),
      );

      type CandidateJobItem = (typeof jobs)[number];

      // Preview mode: until the candidate completes the mandatory profile
      // criteria, the feed returns a lenient selection of live jobs based
      // only on the fields onboarding collected, WITHOUT match scores and
      // with a trimmed payload (no employerId / adVisibility, short
      // description). Applying is blocked server-side in /apply as well.
      if (!isCandidateProfileComplete(candidateProfile)) {
        const eligible = jobs.filter(
          (job: CandidateJobItem) => !rejectedJobIdSet.has(job.id),
        );
        const previewJobs = selectPreviewJobs(candidateProfile, eligible).map(
          (job: CandidateJobItem) => {
            const anonymousEmployer =
              job.adVisibility === "Anonymous" || job.employer.companyAnonymous === true;
            const jobAny = job as typeof job & {
              hideBaseSalary?: boolean | null;
              hideAverageTotalCompensation?: boolean | null;
            };
            const description = job.description
              ? job.description.length > 160
                ? `${job.description.slice(0, 160)}…`
                : job.description
              : null;
            return {
              id: job.id,
              title: job.title,
              iconUrl: anonymousEmployer ? null : (job.employer?.logoUrl ?? null),
              description,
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
              employerName: anonymousEmployer
                ? ""
                : job.employer.companyName ?? job.employer.user.fullName,
              anonymousEmployer,
              publishedAt: job.publishedAt,
              expiresAt: job.expiresAt,
              adDuration: (job as { adDuration?: number | null }).adDuration ?? null,
              applied: Boolean(job.applications[0]),
            };
          },
        );
        return NextResponse.json({
          jobs: previewJobs,
          preview: true,
          totalLive: eligible.length,
        });
      }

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

      // Cheap probe used by the employer profile checklist ("has this
      // employer posted anything?") — no expiry reconcile, no list payload.
      if (searchParams.get("countOnly") === "1") {
        const total = await prisma.jobPosting.count({
          where: { employerId: auth.user.employer.id },
        });
        return NextResponse.json({ total });
      }

      const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
      const statusParam = searchParams.get("status")?.trim() ?? "";
      const validStatuses: readonly ["DRAFT", "PENDING_PAYMENT", "LIVE", "CLOSED", "EXPIRED"] = ["DRAFT", "PENDING_PAYMENT", "LIVE", "CLOSED", "EXPIRED"];
      const status: "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED" | undefined =
        validStatuses.includes(statusParam as "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED")
          ? (statusParam as "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED")
          : undefined;
      const salesInteractionFormat = searchParams.get("salesInteractionFormat") ?? "";

      // Reconcile expiry on this employer's live postings.
      // adDuration is what the employer enters and edits, so we treat it as
      // the source of truth: expiresAt = publishedAt + adDuration weeks.
      // If the recomputed expiry has already passed we flip the status to
      // EXPIRED so the UI can show the renewal CTA. We have no scheduled
      // expiry job, so doing this on read is what keeps statuses honest.
      //
      // Perf: every read below runs in ONE parallel round trip (the DB is
      // far away, so sequential queries dominate the latency). The expiry
      // is computed in memory and patched onto the returned rows; the
      // corresponding writes are issued as a single transaction after the
      // response is sent (`after`). The response shape is unchanged.
      const employerId = auth.user.employer.id;
      const listWhere = {
        employerId,
        ...(status !== undefined ? { status } : {}),
        salesInteractionFormat: salesInteractionFormat || undefined,
        OR: q
          ? [
            { title: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
            { jobRegion: { contains: q, mode: "insensitive" as const } },
          ]
          : undefined,
      };
      const listQuery = () =>
        prisma.jobPosting.findMany({
          where: listWhere,
          include: {
            _count: { select: { applications: true } },
            employer: { select: { logoUrl: true } },
          },
          orderBy: { createdAt: "desc" },
        });

      const [liveJobs, listedJobs, matchAverages, reminderSummaries] = await Promise.all([
        prisma.jobPosting.findMany({
          where: { employerId, status: "LIVE" },
          select: { id: true, publishedAt: true, expiresAt: true, adDuration: true },
        }),
        listQuery(),
        prisma.candidateJobMatch.groupBy({
          by: ["jobId"],
          where: { job: { employerId } },
          _avg: { scorePercent: true },
        }),
        // Apply-reminder usage per job (drives the job card button state).
        // Non-fatal: the list must still load if this lookup fails.
        getApplyReminderSummariesForEmployer(employerId).catch((err) => {
          logApiError(context, err);
          return new Map<string, ApplyReminderSummary>();
        }),
      ]);

      const now = Date.now();
      const expiresAtPatches = new Map<string, Date>();
      const idsToExpire = new Set<string>();
      for (const job of liveJobs) {
        let effectiveExpiresAt: Date | null = job.expiresAt;
        if (job.publishedAt && job.adDuration && job.adDuration > 0) {
          const computed = new Date(
            job.publishedAt.getTime() + job.adDuration * 7 * 24 * 60 * 60 * 1000,
          );
          if (!job.expiresAt || job.expiresAt.getTime() !== computed.getTime()) {
            expiresAtPatches.set(job.id, computed);
            effectiveExpiresAt = computed;
          }
        }
        if (effectiveExpiresAt && effectiveExpiresAt.getTime() < now) {
          idsToExpire.add(job.id);
        }
      }

      const expiryWrites = () => {
        const ops = [
          ...Array.from(expiresAtPatches, ([id, expiresAt]) =>
            prisma.jobPosting.update({ where: { id }, data: { expiresAt } }),
          ),
          ...(idsToExpire.size > 0
            ? [
              prisma.jobPosting.updateMany({
                where: { id: { in: Array.from(idsToExpire) } },
                data: { status: "EXPIRED" },
              }),
            ]
            : []),
        ];
        return prisma.$transaction(ops);
      };

      let jobs: typeof listedJobs;
      if (expiresAtPatches.size === 0 && idsToExpire.size === 0) {
        jobs = listedJobs;
      } else if (status === "EXPIRED" && idsToExpire.size > 0) {
        // Rare: the caller filters on EXPIRED and this request is the one
        // flipping jobs to EXPIRED, so the parallel read could not have
        // included them. Persist first and re-read to stay exact.
        await expiryWrites();
        jobs = await listQuery();
      } else {
        jobs = listedJobs
          .map((job) => {
            const expiresAt = expiresAtPatches.get(job.id);
            const expired = idsToExpire.has(job.id);
            if (expiresAt === undefined && !expired) return job;
            return {
              ...job,
              ...(expiresAt !== undefined ? { expiresAt } : {}),
              ...(expired ? { status: "EXPIRED" as const } : {}),
            };
          })
          // A job flipped to EXPIRED no longer matches a LIVE filter.
          .filter((job) => status === undefined || job.status === status);
        after(() =>
          expiryWrites().catch((err) => {
            logApiError(context, err);
          }),
        );
      }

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
            // Reminder state is only shown on LIVE jobs.
            applyReminder:
              job.status === "LIVE" ? reminderSummaries.get(job.id) ?? null : null,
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
