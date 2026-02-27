export const MULTI_SELECT_SEPARATOR = ", ";

export const AGENT_TYPE_OPTIONS = [
  { value: "phone", label: "Phone" },
  { value: "frontline", label: "Frontline" },
  { value: "hybrid", label: "Hybrid" },
  { value: "field", label: "Field" },
  { value: "retail_floor", label: "Retail floor" },
  { value: "manager", label: "Manager" },
];

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "employee", label: "Employee" },
  { value: "freelancer", label: "Freelancer" },
  { value: "flexible", label: "Flexible" },
];

export const GEOGRAPHIC_FOCUS_OPTIONS = [
  { value: "center", label: "Center" },
  { value: "north", label: "North" },
  { value: "south", label: "South" },
  { value: "jerusalem", label: "Jerusalem" },
  { value: "wfh", label: "Work from home" },
];

export const LANGUAGE_OPTIONS = [
  { value: "hebrew", label: "Hebrew" },
  { value: "english", label: "English" },
  { value: "arabic", label: "Arabic" },
  { value: "spanish", label: "Spanish" },
  { value: "french", label: "French" },
  { value: "russian", label: "Russian" },
];

export const EMPLOYMENT_EXTENT_OPTIONS = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "shifts", label: "Shifts" },
  { value: "flexible", label: "Flexible" },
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

export const EXPERIENCE_BRACKET_OPTIONS = [
  { value: "no_experience", label: "No experience" },
  { value: "0-1", label: "0–1 years" },
  { value: "1-2", label: "1–2 years" },
  { value: "2-3", label: "2–3 years" },
  { value: "3+", label: "3+ years" },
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
