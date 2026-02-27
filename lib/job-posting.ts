const mandatoryCriteriaKeys = [
  "agentType",
  "employmentType",
  "geographicFocus",
  "languages",
  "employmentExtent",
  "baseSalary",
  "totalSalary",
  "leadTypes",
  "experienceBracket",
  "customerTypes",
] as const;

export type MandatoryCriteriaKey = (typeof mandatoryCriteriaKeys)[number];

export type JobMandatoryCriteriaInput = {
  agentType?: string | null;
  employmentType?: string | null;
  geographicFocus?: string | null;
  languages?: string | null;
  employmentExtent?: string | null;
  baseSalary?: number | null;
  totalSalary?: number | null;
  leadTypes?: string | null;
  experienceBracket?: string | null;
  customerTypes?: string | null;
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
  if (isNonEmptyString(input.employmentType)) count += 1;
  if (isNonEmptyString(input.geographicFocus)) count += 1;
  if (isNonEmptyString(input.languages)) count += 1;
  if (isNonEmptyString(input.employmentExtent)) count += 1;
  if (hasNumber(input.baseSalary)) count += 1;
  if (hasNumber(input.totalSalary)) count += 1;
  if (isNonEmptyString(input.leadTypes)) count += 1;
  if (isNonEmptyString(input.experienceBracket)) count += 1;
  if (isNonEmptyString(input.customerTypes)) count += 1;

  return count;
}

export function validateMandatoryCriteria(input: JobMandatoryCriteriaInput) {
  const missing: MandatoryCriteriaKey[] = [];

  if (!isNonEmptyString(input.agentType)) missing.push("agentType");
  if (!isNonEmptyString(input.employmentType)) missing.push("employmentType");
  if (!isNonEmptyString(input.geographicFocus)) missing.push("geographicFocus");
  if (!isNonEmptyString(input.languages)) missing.push("languages");
  if (!isNonEmptyString(input.employmentExtent)) missing.push("employmentExtent");
  if (!hasNumber(input.baseSalary)) missing.push("baseSalary");
  if (!hasNumber(input.totalSalary)) missing.push("totalSalary");
  if (!isNonEmptyString(input.leadTypes)) missing.push("leadTypes");
  if (!isNonEmptyString(input.experienceBracket)) missing.push("experienceBracket");
  if (!isNonEmptyString(input.customerTypes)) missing.push("customerTypes");

  return {
    missing,
    complete: missing.length === 0,
  };
}
