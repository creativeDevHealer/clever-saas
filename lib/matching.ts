import { CandidateProfile, JobPosting } from "@prisma/client";

import { parseMultiSelect } from "./matching-criteria";

type MatchInput = {
  candidate: CandidateProfile & {
    experienceBracket?: string | null;
    customerTypes?: string | null;
  };
  job: JobPosting;
};

const MATCH_THRESHOLD_DEFAULT = 50;

export function getMatchThreshold() {
  const raw = process.env.MATCH_THRESHOLD;
  if (!raw) return MATCH_THRESHOLD_DEFAULT;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return MATCH_THRESHOLD_DEFAULT;
  return Math.max(MATCH_THRESHOLD_DEFAULT, Math.min(100, Math.round(parsed)));
}

function normalizeValue(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

function normalizeList(value: string | null | undefined) {
  return parseMultiSelect(value)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function clampMatchTotal(total: number) {
  return Math.max(0, Math.min(100, Math.round(total)));
}

const LEAD_ORIGIN_PENALTIES: Record<string, number> = {
  prospecting: -100,
  outreach: -100,
  inbound: 0,
  retention: -35,
};

const PROSPECT_TYPE_PENALTIES: Record<string, number> = {
  b2c: -20,
  b2b: -25,
  b2e: -45,
  b2g: -70,
  b2t: -10,
};

const GEO_PENALTIES: Record<string, number> = {
  center: -100,
  south: -100,
  north: -100,
  jerusalem: -100,
  home: -100,
  remote: -100,
};

const EMPLOYMENT_TYPE_PENALTIES: Record<string, number> = {
  employee: -25,
  freelancer: -58,
  flexible: 0,
};

const EMPLOYMENT_SCOPE_PENALTIES: Record<string, number> = {
  full_time: -67,
  part_time: -42,
  shifts: -8,
  flexible: 0,
};

const ACTIVITY_CHANNEL_PENALTIES: Record<string, number> = {
  frontline: -30,
  hybrid: -32,
  phone: -50,
  retail_floor_sales: -18,
  field_sales: -52,
  sales_manager: -75,
};

const LANGUAGE_PENALTIES: Record<string, number> = {
  hebrew: -100,
  english: -100,
  arabic: -100,
  russian: -100,
  french: -100,
  spanish: -100,
  other: -100,
};

function deductLeadOrigin(candidate: string | null | undefined, job: string | null | undefined) {
  const jobReqs = normalizeList(job);
  if (!jobReqs.length) return 0;
  const candidateVals = normalizeList(candidate);
  if (!candidateVals.length) return -100;
  const missing = jobReqs.filter((j) => !candidateVals.includes(j));
  if (!missing.length) return 0;
  return missing.reduce((sum, m) => sum + (LEAD_ORIGIN_PENALTIES[m] ?? -100), 0);
}

function deductProspectType(candidate: string | null | undefined, job: string | null | undefined) {
  const jobReqs = normalizeList(job);
  if (!jobReqs.length) return 0;
  const candidateVals = normalizeList(candidate).filter((v) => v !== "none_unknown");
  if (!candidateVals.length) return -45;
  const missing = jobReqs.filter((j) => !candidateVals.includes(j));
  if (!missing.length) return 0;
  return missing.reduce((sum, m) => sum + (PROSPECT_TYPE_PENALTIES[m] ?? -45), 0);
}

function geoAlias(value: string) {
  const v = value.trim().toLowerCase();
  if (v === "remote") return "home";
  return v;
}

function deductGeographic(candidate: string | null | undefined, job: string | null | undefined) {
  const jobReqs = normalizeList(job).map(geoAlias);
  if (!jobReqs.length) return 0;
  const candidateVals = normalizeList(candidate).map(geoAlias);
  if (!candidateVals.length) return -100;
  const missing = jobReqs.filter((j) => !candidateVals.includes(j));
  if (!missing.length) return 0;
  return missing.reduce((sum, m) => sum + (GEO_PENALTIES[m] ?? -100), 0);
}

function deductEmploymentType(candidate: string | null | undefined, job: string | null | undefined) {
  const left = normalizeValue(candidate);
  const right = normalizeValue(job);
  if (!right) return 0;
  if (!left) return -100;
  if (left === "flexible" || right === "flexible") return 0;
  if (left === right) return 0;
  return EMPLOYMENT_TYPE_PENALTIES[right] ?? -100;
}

function deductEmploymentScope(candidate: string | null | undefined, job: string | null | undefined) {
  const left = normalizeList(candidate);
  const right = normalizeList(job);
  if (!right.length) return 0;
  if (!left.length) return -100;
  if (left.includes("flexible") || right.includes("flexible")) return 0;
  const overlap = left.filter((x) => right.includes(x));
  if (overlap.length) return 0;
  return right.reduce((sum, req) => sum + (EMPLOYMENT_SCOPE_PENALTIES[req] ?? -67), 0);
}

function deductActivityChannels(candidate: string | null | undefined, job: string | null | undefined) {
  const jobReqs = normalizeList(job);
  if (!jobReqs.length) return 0;
  const candidateVals = normalizeList(candidate);
  if (!candidateVals.length) return -100;
  const missing = jobReqs.filter((j) => !candidateVals.includes(j));
  if (!missing.length) return 0;
  return missing.reduce((sum, m) => sum + (ACTIVITY_CHANNEL_PENALTIES[m] ?? -75), 0);
}

function deductLanguages(candidate: string | null | undefined, job: string | null | undefined) {
  const jobReqs = normalizeList(job);
  if (!jobReqs.length) return 0;
  const candidateVals = normalizeList(candidate);
  if (!candidateVals.length) return -100;
  const missing = jobReqs.filter((j) => !candidateVals.includes(j));
  if (!missing.length) return 0;
  return missing.reduce((sum, m) => sum + (LANGUAGE_PENALTIES[m] ?? -100), 0);
}

/**
 * How far below a candidate's stated expectation an offer may sit and
 * still match. Admin-configurable (PRD §10.1); 20% is the value the
 * engine used before it became a setting.
 */
export const DEFAULT_SALARY_TOLERANCE_PERCENT = 20;

function salaryFloorFactor(tolerancePercent: number): number {
  const pct = Number.isFinite(tolerancePercent)
    ? Math.min(100, Math.max(0, tolerancePercent))
    : DEFAULT_SALARY_TOLERANCE_PERCENT;
  return 1 - pct / 100;
}

function deductBaseSalary(
  candidateMin: number | null | undefined,
  employerOffer: number | null | undefined,
  tolerancePercent: number,
) {
  if (candidateMin == null || employerOffer == null) return 0;
  if (candidateMin <= 0) return 0;
  if (employerOffer >= candidateMin * salaryFloorFactor(tolerancePercent)) return 0;
  return -100;
}

function deductAverageSalary(
  candidateMin: number | null | undefined,
  employerAvg: number | null | undefined,
  tolerancePercent: number,
) {
  if (candidateMin == null || employerAvg == null) return 0;
  if (candidateMin <= 0) return 0;
  if (employerAvg >= candidateMin * salaryFloorFactor(tolerancePercent)) return 0;
  return -100;
}

const JOB_EXPERIENCE_ORDER: Record<string, number> = {
  no_experience: 0,
  up_to_1_year: 1,
  up_to_2_years: 2,
  up_to_3_years: 3,
  more_than_3_years: 4,
};

const CANDIDATE_EXPERIENCE_ORDER: Record<string, number> = {
  no_experience: 0,
  "0-1": 1,
  "1-2": 2,
  "2-3": 3,
  "3+": 4,
  up_to_1_year: 1,
  up_to_2_years: 2,
  up_to_3_years: 3,
  more_than_3_years: 4,
};

function deductExperience(candidateBracket: string | null | undefined, jobRequired: string | null | undefined) {
  const jobVals = normalizeList(jobRequired);
  if (!jobVals.length) return 0;
  const cNorm = normalizeValue(candidateBracket);
  const candidateOrder = CANDIDATE_EXPERIENCE_ORDER[cNorm] ?? CANDIDATE_EXPERIENCE_ORDER.no_experience;
  let jobMinOrder = 0;
  for (const v of jobVals) {
    const o = JOB_EXPERIENCE_ORDER[v];
    if (o != null) jobMinOrder = Math.max(jobMinOrder, o);
  }
  if (candidateOrder >= jobMinOrder) return 0;
  if (jobMinOrder <= 0) return 0;
  if (jobMinOrder === 1) return -42;
  if (jobMinOrder === 2) return -27;
  if (jobMinOrder === 3) return -34;
  return -48;
}

export type MatchOptions = {
  /**
   * Salary tolerance from system settings (PRD §10.1). Passed in by the
   * async caller rather than read here, because this function runs inside
   * candidate × job loops and must stay synchronous — a settings lookup
   * per pair would be thousands of redundant queries.
   */
  salaryTolerancePercent?: number;
};

export function calculateMatchPercent(
  { candidate, job }: MatchInput,
  options: MatchOptions = {},
) {
  const c = candidate as MatchInput["candidate"];
  const tolerance = options.salaryTolerancePercent ?? DEFAULT_SALARY_TOLERANCE_PERCENT;
  let total = 100;

  total += deductLeadOrigin(c.leadTypes, job.leadOrigin);
  total += deductProspectType(c.customerTypes ?? null, job.customerTypes);
  total += deductGeographic(c.jobRegion, job.jobRegion);
  total += deductEmploymentType(c.employmentType, job.employmentType);
  total += deductEmploymentScope(c.employmentScope, job.employmentScope);
  total += deductActivityChannels(c.agentType, job.salesInteractionFormat);
  total += deductLanguages(c.languages, job.languagesRequired);
  total += deductBaseSalary(c.baseSalaryExpectation, job.baseSalary, tolerance);
  total += deductAverageSalary(c.totalSalaryExpectation, job.averageTotalCompensation, tolerance);
  total += deductExperience(c.experienceBracket ?? null, job.requiredExperience);

  return clampMatchTotal(total);
}

export function isCandidateMatchingEligible(candidate: CandidateProfile) {
  const c = candidate as any;
  const required = [
    c.agentType,
    c.jobRegion,
    c.employmentScope,
    c.baseSalaryExpectation,
    c.totalSalaryExpectation,
  ];

  const hasAll = required.every((value) => {
    if (typeof value === "number") return Number.isFinite(value);
    return typeof value === "string" && value.trim().length > 0;
  });

  return hasAll;
}
