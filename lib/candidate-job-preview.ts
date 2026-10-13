import { isCandidateMandatoryCoreComplete } from "./job-posting";
import { DEFAULT_SALARY_TOLERANCE_PERCENT } from "./matching";
import { parseMultiSelect } from "./matching-criteria";

/**
 * Candidate-profile fields that gate matching and applying. Shared by the
 * jobs feed (preview mode) and the apply endpoint so both use the exact same
 * definition as the dashboard's "complete your profile" banner.
 */
export const CANDIDATE_COMPLETENESS_SELECT = {
  jobRegion: true,
  agentType: true,
  employmentScope: true,
  languages: true,
  employmentType: true,
  leadTypes: true,
  baseSalaryExpectation: true,
  totalSalaryExpectation: true,
} as const;

export type CandidateCompletenessFields = {
  jobRegion: string | null;
  agentType: string | null;
  employmentScope: string | null;
  languages: string | null;
  employmentType: string | null;
  leadTypes: string | null;
  baseSalaryExpectation: number | null;
  totalSalaryExpectation: number | null;
};

export function isCandidateProfileComplete(candidate: CandidateCompletenessFields | null): boolean {
  if (!candidate) return false;
  return isCandidateMandatoryCoreComplete({
    jobRegion: candidate.jobRegion,
    salesInteractionFormat: candidate.agentType,
    employmentScope: candidate.employmentScope,
    languagesRequired: candidate.languages,
    employmentType: candidate.employmentType,
    leadOrigin: candidate.leadTypes,
    baseSalary: candidate.baseSalaryExpectation,
    averageTotalCompensation: candidate.totalSalaryExpectation,
  });
}

/**
 * Preview selection for candidates whose profile is still incomplete.
 *
 * Only the fields collected as REQUIRED during onboarding (step 3) are used:
 * job region, sales-agent type (salesInteractionFormat), employment scope,
 * and base / total salary expectations. Matching is deliberately lenient:
 * tiers are nested supersets (strict -> relaxed -> loose), the first tier
 * with enough jobs wins, and if nothing matches at all we fall back to the
 * most recent live jobs so the preview is never empty while jobs exist.
 */
export const PREVIEW_JOB_LIMIT = 24;
const PREVIEW_MIN_RESULTS = 3;

type Compat = "yes" | "no" | "unknown";

export type PreviewJobInput = {
  jobRegion: string | null;
  salesInteractionFormat: string | null;
  employmentScope: string | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  hideBaseSalary?: boolean | null;
  hideAverageTotalCompensation?: boolean | null;
  publishedAt: Date | null;
};

function list(value: string | null | undefined) {
  return parseMultiSelect(value)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function overlap(candidate: string[], job: string[]): Compat {
  if (!candidate.length || !job.length) return "unknown";
  return job.some((value) => candidate.includes(value)) ? "yes" : "no";
}

function regionCompat(candidate: string | null, job: string | null): Compat {
  const alias = (v: string) => (v === "remote" ? "home" : v);
  return overlap(list(candidate).map(alias), list(job).map(alias));
}

function scopeCompat(candidate: string | null, job: string | null): Compat {
  const c = list(candidate);
  const j = list(job);
  if (!c.length || !j.length) return "unknown";
  if (c.includes("flexible") || j.includes("flexible")) return "yes";
  return overlap(c, j);
}

function salaryCompat(
  candidateMin: number | null,
  offer: number | null,
  hidden: boolean,
): Compat {
  // A hidden salary must not influence what the candidate sees, otherwise
  // the preview would indirectly reveal it.
  if (hidden || candidateMin == null || candidateMin <= 0 || offer == null) return "unknown";
  const floor = candidateMin * (1 - DEFAULT_SALARY_TOLERANCE_PERCENT / 100);
  return offer >= floor ? "yes" : "no";
}

export function selectPreviewJobs<T extends PreviewJobInput>(
  candidate: Pick<
    CandidateCompletenessFields,
    "jobRegion" | "agentType" | "employmentScope" | "baseSalaryExpectation" | "totalSalaryExpectation"
  > | null,
  jobs: T[],
  limit = PREVIEW_JOB_LIMIT,
): T[] {
  const recency = (job: T) => (job.publishedAt ? job.publishedAt.getTime() : 0);
  const byRecency = [...jobs].sort((a, b) => recency(b) - recency(a));
  if (!candidate) return byRecency.slice(0, limit);

  const scored = byRecency.map((job) => {
    const region = regionCompat(candidate.jobRegion, job.jobRegion);
    const format = overlap(list(candidate.agentType), list(job.salesInteractionFormat));
    const scope = scopeCompat(candidate.employmentScope, job.employmentScope);
    const base = salaryCompat(candidate.baseSalaryExpectation, job.baseSalary, Boolean(job.hideBaseSalary));
    const total = salaryCompat(
      candidate.totalSalaryExpectation,
      job.averageTotalCompensation,
      Boolean(job.hideAverageTotalCompensation),
    );
    const salary: Compat = base === "no" || total === "no" ? "no" : base === "yes" || total === "yes" ? "yes" : "unknown";
    const all = [region, format, scope, salary];
    return {
      job,
      region,
      format,
      scope,
      salary,
      yes: all.filter((c) => c === "yes").length,
    };
  });

  type Scored = (typeof scored)[number];
  const tiers: Array<(s: Scored) => boolean> = [
    (s) => s.region !== "no" && s.format !== "no" && s.scope !== "no" && s.salary !== "no",
    (s) => s.region !== "no" && s.format !== "no",
    (s) => s.region === "yes" || s.format === "yes",
  ];

  let selected: Scored[] = [];
  for (const tier of tiers) {
    const matches = scored.filter(tier);
    selected = matches;
    if (matches.length >= PREVIEW_MIN_RESULTS) break;
  }

  if (!selected.length) return byRecency.slice(0, limit);

  // Stable sort: more satisfied criteria first; ties keep recency order.
  return [...selected]
    .sort((a, b) => b.yes - a.yes)
    .slice(0, limit)
    .map((s) => s.job);
}
