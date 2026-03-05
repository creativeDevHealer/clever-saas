export const MULTI_SELECT_SEPARATOR = ", ";


export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "employee", label: "Employee" },
  { value: "freelancer", label: "Freelancer" },
  { value: "flexible", label: "Flexible" },
];

export const LANGUAGE_OPTIONS = [
  { value: "hebrew", label: "Hebrew" },
  { value: "english", label: "English" },
  { value: "arabic", label: "Arabic" },
  { value: "spanish", label: "Spanish" },
  { value: "french", label: "French" },
  { value: "russian", label: "Russian" },
];

export const LEAD_ORIGIN_OPTIONS = [
  { value: "inbound", label: "Inbound" },
  { value: "outreach", label: "Outreach" },
  { value: "prospecting", label: "Prospecting" },
  { value: "retention", label: "Retention" },
];

export const CUSTOMER_TYPE_OPTIONS = [
  { value: "b2c", label: "B2C" },
  { value: "b2b", label: "B2B" },
  { value: "b2e", label: "B2E" },
  { value: "b2g", label: "B2G" },
  { value: "b2t", label: "B2T" },
  { value: "none_unknown", label: "None/Unknown" },
];

export function parseMultiSelect(value: string | null | undefined) {
  if (!value) return [] as string[];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function serializeMultiSelect(values: string[]) {
  const cleaned = values.map((value) => value.trim()).filter(Boolean);
  return cleaned.join(MULTI_SELECT_SEPARATOR);
}
