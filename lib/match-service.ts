import { JobStatus, PrismaClient } from "@prisma/client";

import { visibleCandidateWhere, visibleEmployerJobWhere } from "./account-visibility";
import { computeCustomerTypes, computeExperienceBracket } from "./experience";
import {
  calculateMatchPercent,
  getMatchThreshold,
  isCandidateMatchingEligible,
} from "./matching";
import { notifyEmployersOfNewCandidateMatches } from "./notifications";
import { getPlatformSettings } from "./platform-settings";

async function candidateWithMatchFields(prisma: PrismaClient, candidateId: string) {
  const candidate = await prisma.candidateProfile.findUnique({
    where: { id: candidateId },
  });
  if (!candidate) return null;
  const history = await prisma.employmentHistory.findMany({
    where: { candidateId },
  });
  const experienceBracket = computeExperienceBracket(history);
  const customerTypes = computeCustomerTypes(history);
  return { ...candidate, experienceBracket, customerTypes };
}

/**
 * A job is eligible for system recommendations only if it carries at
 * least one salary signal — Base Salary or Average Total Compensation.
 * Per the May-2026 PRD addendum, employers may publish a job with both
 * salary fields empty; in that case the matching engine generates no
 * recommendations and the employer's "View Candidates → Recommendations"
 * list is empty. Whether the values are publicly visible is independent
 * (controlled by `hideBaseSalary` / `hideAverageTotalCompensation`).
 */
function jobHasSalarySignal(job: {
  baseSalary?: number | null;
  averageTotalCompensation?: number | null;
}): boolean {
  const base = job.baseSalary ?? 0;
  const avg = job.averageTotalCompensation ?? 0;
  return base > 0 || avg > 0;
}

/**
 * Recompute this candidate's match rows against all live jobs.
 *
 * Returns the jobIds the candidate now matches at/above the recommendation
 * threshold that they did NOT match before this recompute — i.e. the set
 * of employers who just gained a new qualifying candidate. Callers use
 * this to fire MATCH_UPDATE_EMPLOYER without re-notifying on every profile
 * edit (a job already matched stays out of the returned set).
 */
export async function recalculateCandidateMatches(
  prisma: PrismaClient,
  candidateId: string,
): Promise<string[]> {
  const candidate = await candidateWithMatchFields(prisma, candidateId);
  if (!candidate) return [];
  if (!isCandidateMatchingEligible(candidate)) return [];

  const threshold = getMatchThreshold();
  // Read once per recalculation and threaded through the loop below, so
  // calculateMatchPercent can stay synchronous (PRD §10.1).
  const { salaryTolerancePercent } = await getPlatformSettings();

  // Snapshot which jobs this candidate already qualified for, so we only
  // surface threshold crossings (new matches) to employers.
  const before = await prisma.candidateJobMatch.findMany({
    where: { candidateId, scorePercent: { gte: threshold } },
    select: { jobId: true },
  });
  const alreadyMatched = new Set(before.map((row) => row.jobId));

  const liveJobs = await prisma.jobPosting.findMany({
    where: { status: JobStatus.LIVE, ...visibleEmployerJobWhere },
  });

  // Only score against jobs with a salary signal — others are ineligible
  // for recommendations regardless of who's looking at them.
  const eligibleJobs = liveJobs.filter(jobHasSalarySignal);

  if (!eligibleJobs.length) {
    await prisma.candidateJobMatch.deleteMany({ where: { candidateId } });
    return [];
  }

  const rows = eligibleJobs.map((job) => ({
    candidateId,
    jobId: job.id,
    scorePercent: calculateMatchPercent({ candidate, job }, { salaryTolerancePercent }),
  }));

  await prisma.$transaction([
    prisma.candidateJobMatch.deleteMany({ where: { candidateId } }),
    prisma.candidateJobMatch.createMany({ data: rows }),
  ]);

  return rows
    .filter((row) => row.scorePercent >= threshold && !alreadyMatched.has(row.jobId))
    .map((row) => row.jobId);
}

/**
 * Recompute candidate matches and, for any job the candidate newly
 * qualifies for, notify the owning employer (MATCH_UPDATE_EMPLOYER).
 * Use this from candidate-side write paths (onboarding, employment
 * history) so employers learn about new matching candidates. Safe to run
 * post-response — it's best-effort and never throws to the caller.
 */
export async function recalculateCandidateMatchesAndNotify(
  prisma: PrismaClient,
  candidateId: string,
): Promise<void> {
  const newlyMatchedJobIds = await recalculateCandidateMatches(prisma, candidateId);
  if (newlyMatchedJobIds.length) {
    await notifyEmployersOfNewCandidateMatches(candidateId, newlyMatchedJobIds, prisma);
  }
}

/**
 * Recompute a job's match rows against all onboarded candidates.
 *
 * Returns the candidateIds that now match this job at/above threshold but
 * did NOT before — i.e. candidates who just became a new recommendation
 * for this job (e.g. after the employer edited criteria on a live job).
 * Callers use this to fire MATCH_UPDATE_CANDIDATE only on threshold
 * crossings, never re-notifying candidates who already matched.
 */
export async function recalculateJobMatches(
  prisma: PrismaClient,
  jobId: string,
): Promise<string[]> {
  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
  });
  if (!job) return [];

  // Job opted out of recommendations by leaving both salary fields
  // blank. Wipe any leftover matches (e.g. from a prior edit when the
  // salary was set) so the employer's recommendations list reflects the
  // new state immediately.
  if (!jobHasSalarySignal(job)) {
    await prisma.candidateJobMatch.deleteMany({ where: { jobId } });
    return [];
  }

  const threshold = getMatchThreshold();
  const { salaryTolerancePercent } = await getPlatformSettings();

  // Snapshot which candidates already qualified for this job, so we only
  // surface threshold crossings (new recommendations) to candidates.
  const before = await prisma.candidateJobMatch.findMany({
    where: { jobId, scorePercent: { gte: threshold } },
    select: { candidateId: true },
  });
  const alreadyMatched = new Set(before.map((row) => row.candidateId));

  const candidates = await prisma.candidateProfile.findMany({
    where: { onboardingCompleted: true, ...visibleCandidateWhere },
  });

  if (!candidates.length) {
    await prisma.candidateJobMatch.deleteMany({ where: { jobId } });
    return [];
  }

  const candidateIds = candidates.map((c) => c.id);
  const allHistory = await prisma.employmentHistory.findMany({
    where: { candidateId: { in: candidateIds } },
  });
  const historyByCandidate = new Map<string, typeof allHistory>();
  for (const h of allHistory) {
    const list = historyByCandidate.get(h.candidateId) ?? [];
    list.push(h);
    historyByCandidate.set(h.candidateId, list);
  }

  const rows: { candidateId: string; jobId: string; scorePercent: number }[] = [];
  for (const row of candidates) {
    const history = historyByCandidate.get(row.id) ?? [];
    const experienceBracket = computeExperienceBracket(history);
    const customerTypes = computeCustomerTypes(history);
    const candidate = { ...row, experienceBracket, customerTypes };
    if (!isCandidateMatchingEligible(candidate)) continue;
    rows.push({
      candidateId: candidate.id,
      jobId: job.id,
      scorePercent: calculateMatchPercent({ candidate, job }, { salaryTolerancePercent }),
    });
  }

  await prisma.$transaction([
    prisma.candidateJobMatch.deleteMany({ where: { jobId } }),
    ...(rows.length ? [prisma.candidateJobMatch.createMany({ data: rows })] : []),
  ]);

  return rows
    .filter((row) => row.scorePercent >= threshold && !alreadyMatched.has(row.candidateId))
    .map((row) => row.candidateId);
}
