const mandatoryCriteriaKeys = [
  "agentType",
  "availability",
  "leadTypes",
  "baseSalary",
  "totalSalary",
  "region",
  "city",
  "positionScope",
  "employmentType",
  "interactionType",
] as const;

export type MandatoryCriteriaKey = (typeof mandatoryCriteriaKeys)[number];

export type JobMandatoryCriteriaInput = {
  agentType?: string | null;
  availability?: string | null;
  leadTypes?: string | null;
  baseSalary?: number | null;
  totalSalary?: number | null;
  region?: string | null;
  city?: string | null;
  positionScope?: string | null;
  employmentType?: string | null;
  interactionType?: string | null;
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

export function countMandatoryCriteria(input: JobMandatoryCriteriaInput) {
  let count = 0;

  if (isNonEmptyString(input.agentType)) count += 1;
  if (isNonEmptyString(input.availability)) count += 1;
  if (isNonEmptyString(input.leadTypes)) count += 1;
  if (hasNumber(input.baseSalary)) count += 1;
  if (hasNumber(input.totalSalary)) count += 1;
  if (isNonEmptyString(input.region)) count += 1;
  if (isNonEmptyString(input.city)) count += 1;
  if (isNonEmptyString(input.positionScope)) count += 1;
  if (isNonEmptyString(input.employmentType)) count += 1;
  if (isNonEmptyString(input.interactionType)) count += 1;

  return count;
}

export function validateMandatoryCriteria(input: JobMandatoryCriteriaInput) {
  const missing: MandatoryCriteriaKey[] = [];

  if (!isNonEmptyString(input.agentType)) missing.push("agentType");
  if (!isNonEmptyString(input.availability)) missing.push("availability");
  if (!isNonEmptyString(input.leadTypes)) missing.push("leadTypes");
  if (!hasNumber(input.baseSalary)) missing.push("baseSalary");
  if (!hasNumber(input.totalSalary)) missing.push("totalSalary");
  if (!isNonEmptyString(input.region)) missing.push("region");
  if (!isNonEmptyString(input.city)) missing.push("city");
  if (!isNonEmptyString(input.positionScope)) missing.push("positionScope");
  if (!isNonEmptyString(input.employmentType)) missing.push("employmentType");
  if (!isNonEmptyString(input.interactionType)) missing.push("interactionType");

  return {
    missing,
    complete: missing.length === 0,
  };
}
