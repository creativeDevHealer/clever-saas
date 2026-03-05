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

export const SALES_INTERACTION_FORMAT_OPTIONS = [
  { value: "phone", label: "Phone" },
  { value: "frontline", label: "Frontline (In-person)" },
  { value: "hybrid", label: "Hybrid (In-person + Phone)" },
  { value: "field_sales", label: "Field Sales" },
  { value: "retail_floor_sales", label: "Retail Floor Sales" },
  { value: "sales_manager", label: "Sales Manager (Team/Department)" },
];

export const EMPLOYMENT_SCOPE_OPTIONS = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "shifts", label: "Shifts" },
  { value: "flexible", label: "Flexible" },
];

export const REQUIRED_EXPERIENCE_OPTIONS = [
  { value: "no_experience", label: "No experience" },
  { value: "up_to_1_year", label: "Up to 1 year of experience" },
  { value: "up_to_2_years", label: "Up to 2 years of experience" },
  { value: "up_to_3_years", label: "Up to 3 years of experience" },
  { value: "more_than_3_years", label: "More than 3 years of experience" },
];

export const JOB_REGION_OPTIONS = [
  { value: "center", label: "Central Israel" },
  { value: "north", label: "Northern Israel" },
  { value: "south", label: "Southern Israel" },
  { value: "jerusalem", label: "Jerusalem" },
  { value: "haifa", label: "Haifa" },
  { value: "tel_aviv", label: "Tel Aviv" },
  { value: "beer_sheva", label: "Beer Sheva" },
  { value: "nationwide", label: "Nationwide" },
  { value: "remote", label: "Remote" },
];

export const AVAILABILITY_OPTIONS = [
  { value: "immediate", label: "Available immediately" },
  { value: "within_1_week", label: "Available within 1 week" },
  { value: "within_2_weeks", label: "Available within 2 weeks" },
];

export const CANDIDATE_BENEFITS_PERKS_OPTIONS = [
  { value: "boutique_company", label: "Boutique company" },
  { value: "small_company", label: "Small company" },
  { value: "large_company", label: "Large company" },
  { value: "startup", label: "Startup" },
  { value: "established_company", label: "Established company" },
  { value: "hybrid_work", label: "Hybrid work" },
  { value: "remote_work", label: "Remote work" },
  { value: "flexible_hours", label: "Flexible hours" },
  { value: "training_fund", label: "Training fund" },
  { value: "gym", label: "Gym" },
  { value: "meal_card", label: "Meal card" },
  { value: "parking", label: "Parking" },
  { value: "relocation", label: "Relocation" },
  { value: "team_events", label: "Team events" },
];

export function parseMultiSelect(value: string | null | undefined) {
  if (!value) return [] as string[];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
}

export function serializeMultiSelect(values: string[]) {
  const cleaned = values.map((value) => value.trim()).filter(Boolean);
  return cleaned.join(MULTI_SELECT_SEPARATOR);
}
