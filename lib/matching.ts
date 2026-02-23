import { CandidateProfile, JobPosting } from "@prisma/client";

type MatchInput = {
  candidate: CandidateProfile;
  job: JobPosting;
};

function normalizeList(value: string | null | undefined) {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function compareText(left: string | null | undefined, right: string | null | undefined) {
  if (!left || !right) return false;
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function compareSalary(candidate: number | null, job: number | null, tolerance = 0.2) {
  if (!candidate || !job) return false;
  const min = job * (1 - tolerance);
  const max = job * (1 + tolerance);
  return candidate >= min && candidate <= max;
}

function compareLeadTypes(candidate: string | null, job: string | null) {
  const left = normalizeList(candidate);
  const right = normalizeList(job);
  if (!left.length || !right.length) return false;
  return left.some((item) => right.includes(item));
}

export function calculateMatchPercent({ candidate, job }: MatchInput) {
  const checks = [
    compareText(candidate.agentType, job.agentType),
    compareText(candidate.availability, job.availability),
    compareLeadTypes(candidate.leadTypes, job.leadTypes),
    compareSalary(candidate.baseSalaryExpectation, job.baseSalary),
    compareSalary(candidate.totalSalaryExpectation, job.totalSalary),
    compareText(candidate.region, job.region),
    compareText(candidate.city, job.city),
    compareText(candidate.positionScope, job.positionScope),
    compareText(candidate.employmentType, job.employmentType),
    compareText(candidate.interactionType, job.interactionType),
  ];

  const matched = checks.filter(Boolean).length;
  return Math.round((matched / checks.length) * 100);
}
