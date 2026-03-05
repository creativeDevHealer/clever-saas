import { CandidateProfile, JobPosting } from "@prisma/client";

import { parseMultiSelect } from "./matching-criteria";

type MatchInput = {
  candidate: CandidateProfile;
  job: JobPosting;
};

const MATCH_THRESHOLD_DEFAULT = 50;

export function getMatchThreshold() {
  const raw = process.env.MATCH_THRESHOLD;
  if (!raw) return MATCH_THRESHOLD_DEFAULT;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return MATCH_THRESHOLD_DEFAULT;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function normalizeValue(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

function normalizeList(value: string | null | undefined) {
  return parseMultiSelect(value)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function scoreSingleSelect(candidate: string | null | undefined, employer: string | null | undefined) {
  const left = normalizeValue(candidate);
  const right = normalizeValue(employer);
  if (!left || !right) return 0;
  if (left === "flexible" || right === "flexible") return 1;
  return left === right ? 1 : 0;
}

function scoreMultiSelect(candidate: string | null | undefined, employer: string | null | undefined) {
  const left = normalizeList(candidate);
  const right = normalizeList(employer);
  if (!right.length) return 0;
  if (!left.length) return 0;
  const missing = right.filter((item) => !left.includes(item));
  const score = 1 - missing.length / right.length;
  return Math.max(0, Math.min(1, score));
}

function scoreSalary(candidateMin: number | null | undefined, employerOffer: number | null | undefined) {
  if (candidateMin == null || employerOffer == null) return 0;
  if (candidateMin <= 0) return 1;
  const floor = candidateMin * 0.8;
  if (employerOffer < floor) return 0;
  if (employerOffer >= candidateMin) return 1;
  return (employerOffer - floor) / (candidateMin - floor);
}

function scoreExperience(candidateBracket: string | null | undefined, employerBrackets: string | null | undefined) {
  const candidateValue = normalizeValue(candidateBracket || "no_experience");
  const employerValues = normalizeList(employerBrackets);
  if (!employerValues.length) return 0;
  if (employerValues.includes("no_experience")) return 1;
  return employerValues.includes(candidateValue) ? 1 : 0;
}

export function calculateMatchPercent({ candidate, job }: MatchInput) {
  const scores = [
    scoreMultiSelect(candidate.agentType, job.salesInteractionFormat),
    scoreSingleSelect(candidate.employmentType, job.employmentType),
    scoreMultiSelect(candidate.geographicFocus, job.jobRegion),
    scoreMultiSelect(candidate.languages, job.languagesRequired),
    scoreSingleSelect(candidate.employmentExtent, job.employmentScope),
    scoreSalary(candidate.baseSalaryExpectation, job.baseSalary),
    scoreSalary(candidate.totalSalaryExpectation, job.averageTotalCompensation),
    scoreMultiSelect(candidate.leadTypes, job.leadOrigin),
    scoreExperience(candidate.experienceBracket, job.requiredExperience),
    scoreMultiSelect(candidate.customerTypes ?? "none_unknown", job.customerTypes),
  ];

  const avg = scores.reduce((sum, value) => sum + value, 0) / scores.length;
  return Math.round(avg * 100);
}

export function isCandidateMatchingEligible(candidate: CandidateProfile) {
  const required = [
    candidate.agentType,
    candidate.employmentType,
    candidate.geographicFocus,
    candidate.languages,
    candidate.employmentExtent,
    candidate.baseSalaryExpectation,
    candidate.totalSalaryExpectation,
    candidate.leadTypes,
  ];

  const hasAll = required.every((value) => {
    if (typeof value === "number") return Number.isFinite(value);
    return typeof value === "string" && value.trim().length > 0;
  });

  return hasAll;
}
