// Salary fields (baseSalary, averageTotalCompensation) used to be part
// of this list but were removed in the May-2026 PRD addendum: employers
// can now publish a job without disclosing salary. The matching engine
// still uses salary internally when present (see lib/matching.ts), but
// it isn't required to clear the publish gate.
const mandatoryCriteriaKeys = [
  "requiredExperience",
  "jobRegion",
  "salesInteractionFormat",
  "employmentScope",
  "languagesRequired",
  "employmentType",
  "customerTypes",
  "leadOrigin",
] as const;

/** Total number of mandatory criteria a job must satisfy to publish. */
export const MANDATORY_CRITERIA_TOTAL = mandatoryCriteriaKeys.length;

export type MandatoryCriteriaKey = (typeof mandatoryCriteriaKeys)[number];

export type JobMandatoryCriteriaInput = {
  requiredExperience?: string | null;
  jobRegion?: string | null;
  salesInteractionFormat?: string | null;
  employmentScope?: string | null;
  languagesRequired?: string | null;
  employmentType?: string | null;
  customerTypes?: string | null;
  leadOrigin?: string | null;
  // Kept on the input type for backward compatibility with callers that
  // still spread the full job shape — no longer counted toward the gate.
  baseSalary?: number | null;
  averageTotalCompensation?: number | null;
};

export function getMandatoryCriteriaKeys() {
  return [...mandatoryCriteriaKeys];
}

export function isNonEmptyString(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizeNullableString(value: string | null | undefined) {
  if (!isNonEmptyString(value)) {
    return null;
  }
  return value.trim();
}

function hasNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value);
}

export type CandidateMandatoryCoreInput = {
  jobRegion: string | null;
  salesInteractionFormat: string | null;
  employmentScope: string | null;
  languagesRequired: string | null;
  employmentType: string | null;
  leadOrigin: string | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
};

export type CandidateMandatoryCoreKey = keyof CandidateMandatoryCoreInput;

/**
 * Single source of truth for the candidate's required matching fields (the
 * ones that gate personally-matched jobs). Returns the keys that are still
 * empty, in a stable order. `isCandidateMandatoryCoreComplete` and the
 * profile page's "missing required fields" guide both build on this.
 */
export function getMissingCandidateMandatoryCore(
  input: CandidateMandatoryCoreInput,
): CandidateMandatoryCoreKey[] {
  const missing: CandidateMandatoryCoreKey[] = [];
  if (!isNonEmptyString(input.jobRegion)) missing.push("jobRegion");
  if (!isNonEmptyString(input.salesInteractionFormat)) missing.push("salesInteractionFormat");
  if (!isNonEmptyString(input.employmentScope)) missing.push("employmentScope");
  if (!isNonEmptyString(input.languagesRequired)) missing.push("languagesRequired");
  if (!isNonEmptyString(input.employmentType)) missing.push("employmentType");
  if (!isNonEmptyString(input.leadOrigin)) missing.push("leadOrigin");
  if (!hasNumber(input.baseSalary)) missing.push("baseSalary");
  if (!hasNumber(input.averageTotalCompensation)) missing.push("averageTotalCompensation");
  return missing;
}

export function isCandidateMandatoryCoreComplete(input: CandidateMandatoryCoreInput) {
  return getMissingCandidateMandatoryCore(input).length === 0;
}

export function countMandatoryCriteria(input: JobMandatoryCriteriaInput) {
  let count = 0;

  if (isNonEmptyString(input.requiredExperience)) count += 1;
  if (isNonEmptyString(input.jobRegion)) count += 1;
  if (isNonEmptyString(input.salesInteractionFormat)) count += 1;
  if (isNonEmptyString(input.employmentScope)) count += 1;
  if (isNonEmptyString(input.languagesRequired)) count += 1;
  if (isNonEmptyString(input.employmentType)) count += 1;
  if (isNonEmptyString(input.customerTypes)) count += 1;
  if (isNonEmptyString(input.leadOrigin)) count += 1;

  return count;
}

/**
 * Total completeness denominator shown on employer ad cards (the 8
 * publish-gate fields plus the two salary fields). Salary visibility
 * (hideBaseSalary / hideAverageTotalCompensation) does not affect the
 * score — only whether the value was entered.
 */
export const JOB_COMPLETENESS_TOTAL = MANDATORY_CRITERIA_TOTAL + 2;

export function countJobCompletenessScore(input: JobMandatoryCriteriaInput) {
  let count = countMandatoryCriteria(input);
  if (hasNumber(input.baseSalary)) count += 1;
  if (hasNumber(input.averageTotalCompensation)) count += 1;
  return count;
}

export function validateMandatoryCriteria(input: JobMandatoryCriteriaInput) {
  const missing: MandatoryCriteriaKey[] = [];

  if (!isNonEmptyString(input.requiredExperience)) missing.push("requiredExperience");
  if (!isNonEmptyString(input.jobRegion)) missing.push("jobRegion");
  if (!isNonEmptyString(input.salesInteractionFormat)) missing.push("salesInteractionFormat");
  if (!isNonEmptyString(input.employmentScope)) missing.push("employmentScope");
  if (!isNonEmptyString(input.languagesRequired)) missing.push("languagesRequired");
  if (!isNonEmptyString(input.employmentType)) missing.push("employmentType");
  if (!isNonEmptyString(input.customerTypes)) missing.push("customerTypes");
  if (!isNonEmptyString(input.leadOrigin)) missing.push("leadOrigin");

  return {
    missing,
    complete: missing.length === 0,
  };
}
