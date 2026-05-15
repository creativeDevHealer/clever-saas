export const MULTI_SELECT_SEPARATOR = ", ";

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "employee", label: "Employee", i18nKey: "employmentType.employee" },
  { value: "freelancer", label: "Freelancer", i18nKey: "employmentType.freelancer" },
  { value: "flexible", label: "Flexible", i18nKey: "employmentType.flexible" },
];

export const LANGUAGE_OPTIONS = [
  { value: "hebrew", label: "Hebrew", i18nKey: "language.hebrew" },
  { value: "english", label: "English", i18nKey: "language.english" },
  { value: "arabic", label: "Arabic", i18nKey: "language.arabic" },
  { value: "spanish", label: "Spanish", i18nKey: "language.spanish" },
  { value: "french", label: "French", i18nKey: "language.french" },
  { value: "russian", label: "Russian", i18nKey: "language.russian" },
];

export const LEAD_ORIGIN_OPTIONS = [
  { value: "inbound", label: "Inbound", i18nKey: "leadOrigin.inbound" },
  { value: "outreach", label: "Outreach", i18nKey: "leadOrigin.outreach" },
  { value: "prospecting", label: "Prospecting", i18nKey: "leadOrigin.prospecting" },
  { value: "retention", label: "Retention", i18nKey: "leadOrigin.retention" },
];

export const CUSTOMER_TYPE_OPTIONS = [
  { value: "b2c", label: "B2C", i18nKey: "customerType.b2c" },
  { value: "b2b", label: "B2B", i18nKey: "customerType.b2b" },
  { value: "b2e", label: "B2E", i18nKey: "customerType.b2e" },
  { value: "b2g", label: "B2G", i18nKey: "customerType.b2g" },
  { value: "b2t", label: "B2T", i18nKey: "customerType.b2t" },
  { value: "none_unknown", label: "None/Unknown", i18nKey: "customerType.none_unknown" },
];

export const SALES_INTERACTION_FORMAT_OPTIONS = [
  { value: "phone", label: "Phone", i18nKey: "salesFormat.phone" },
  { value: "frontline", label: "Frontline (In-person)", i18nKey: "salesFormat.frontline" },
  { value: "hybrid", label: "Hybrid (In-person + Phone)", i18nKey: "salesFormat.hybrid" },
  { value: "field_sales", label: "Field Sales", i18nKey: "salesFormat.field_sales" },
  { value: "retail_floor_sales", label: "Retail Floor Sales", i18nKey: "salesFormat.retail_floor_sales" },
  { value: "sales_manager", label: "Sales Manager (Team/Department)", i18nKey: "salesFormat.sales_manager" },
];

export const EMPLOYMENT_SCOPE_OPTIONS = [
  { value: "full_time", label: "Full-time", i18nKey: "employmentScope.full_time" },
  { value: "part_time", label: "Part-time", i18nKey: "employmentScope.part_time" },
  { value: "shifts", label: "Shifts", i18nKey: "employmentScope.shifts" },
  { value: "flexible", label: "Flexible", i18nKey: "employmentScope.flexible" },
];

export const REQUIRED_EXPERIENCE_OPTIONS = [
  { value: "no_experience", label: "No experience", i18nKey: "requiredExperience.no_experience" },
  { value: "up_to_1_year", label: "Up to 1 year of experience", i18nKey: "requiredExperience.up_to_1_year" },
  { value: "up_to_2_years", label: "Up to 2 years of experience", i18nKey: "requiredExperience.up_to_2_years" },
  { value: "up_to_3_years", label: "Up to 3 years of experience", i18nKey: "requiredExperience.up_to_3_years" },
  { value: "more_than_3_years", label: "More than 3 years of experience", i18nKey: "requiredExperience.more_than_3_years" },
];

export const JOB_REGION_OPTIONS = [
  { value: "center", label: "Central Israel", i18nKey: "jobRegion.center" },
  { value: "north", label: "Northern Israel", i18nKey: "jobRegion.north" },
  { value: "south", label: "Southern Israel", i18nKey: "jobRegion.south" },
  { value: "jerusalem", label: "Jerusalem", i18nKey: "jobRegion.jerusalem" },
  { value: "home", label: "Work From Home", i18nKey: "jobRegion.home" },
];

export const AVAILABILITY_OPTIONS = [
  { value: "immediate", label: "Available immediately", i18nKey: "availability.immediate" },
  { value: "within_1_week", label: "Available within 1 week", i18nKey: "availability.within_1_week" },
  { value: "within_2_weeks", label: "Available within 2 weeks", i18nKey: "availability.within_2_weeks" },
  { value: "within_1_month", label: "Available within 1 month", i18nKey: "availability.within_1_month" },
];

export const CANDIDATE_BENEFITS_PERKS_OPTIONS = [
  { value: "boutique_company", label: "Boutique company", i18nKey: "benefitsPerks.boutique_company" },
  { value: "small_company", label: "Small company", i18nKey: "benefitsPerks.small_company" },
  { value: "large_company", label: "Large company", i18nKey: "benefitsPerks.large_company" },
  { value: "startup", label: "Startup", i18nKey: "benefitsPerks.startup" },
  { value: "hybrid_work", label: "Hybrid role", i18nKey: "benefitsPerks.hybrid_work" },
  { value: "flexible_hours", label: "Flexible hours", i18nKey: "benefitsPerks.flexible_hours" },
  { value: "training_fund", label: "Training fund", i18nKey: "benefitsPerks.training_fund" },
  { value: "gym", label: "Gym", i18nKey: "benefitsPerks.gym" },
  { value: "parking", label: "Parking", i18nKey: "benefitsPerks.parking" },
  { value: "meal_card", label: "Cibus / Ten Bis card", i18nKey: "benefitsPerks.meal_card" },
  { value: "company_events", label: "Company events", i18nKey: "benefitsPerks.company_events" },
  { value: "company_retreats", label: "Company retreats", i18nKey: "benefitsPerks.company_retreats" },
  { value: "team_building_evenings", label: "Team-building evenings", i18nKey: "benefitsPerks.team_building_evenings" },
  { value: "relocation", label: "Relocation", i18nKey: "benefitsPerks.relocation" },
  { value: "company_car", label: "Company car / car allowance", i18nKey: "benefitsPerks.company_car" },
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
