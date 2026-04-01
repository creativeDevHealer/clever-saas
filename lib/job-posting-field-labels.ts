import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
} from "@/lib/matching-criteria";

const valueLabelMaps: Record<string, Record<string, string>> = {
  "Required experience": Object.fromEntries(
    REQUIRED_EXPERIENCE_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Sales interaction format": Object.fromEntries(
    SALES_INTERACTION_FORMAT_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Employment type": Object.fromEntries(
    EMPLOYMENT_TYPE_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Employment scope": Object.fromEntries(
    EMPLOYMENT_SCOPE_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Job region": Object.fromEntries(
    JOB_REGION_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Languages (required)": Object.fromEntries(
    LANGUAGE_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  Languages: Object.fromEntries(
    LANGUAGE_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Lead origin": Object.fromEntries(
    LEAD_ORIGIN_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Lead types": Object.fromEntries(
    LEAD_ORIGIN_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Customer types": Object.fromEntries(
    CUSTOMER_TYPE_OPTIONS.map((opt) => [String(opt.value).toLowerCase(), opt.label]),
  ),
  "Days / working hours": {
    sunday_thursday: "Sunday–Thursday",
    sunday_friday: "Sunday–Friday",
    monday_friday: "Monday–Friday",
    alternating_saturdays: "Alternating Saturdays",
    alternating_fridays: "Alternating Fridays",
    "9_18": "9-18",
    "9_17": "9-17",
    "10_18": "10-18",
    "8_17": "8-17",
    morning_shift: "Morning shift",
    evening_shift: "Evening shift",
    flexible_hours: "Flexible hours throughout the day",
  },
  "Sales methodology": {
    empathetic: "Empathetic",
    assertive: "Assertive",
    flexible: "Flexible / No fixed method",
  },
  "KPIs / measurements": {
    conversion_rate: "Conversion rate",
    monthly_sales_targets: "Monthly sales targets",
    daily_sales_targets: "Daily sales targets",
    daily_call_volume: "Daily call volume",
    average_call_duration: "Average call duration",
    deal_cancellation_rate: "Deal cancellation rate",
    number_of_meetings_scheduled: "Number of meetings scheduled",
    number_of_meetings_completed: "Number of meetings completed (held)",
    number_of_leads_in_pipeline: "Number of leads in pipeline",
    number_of_quotes_proposals_sent: "Number of quotes/proposals sent",
    customer_satisfaction: "Customer satisfaction",
    other: "Other",
  },
  "Coaching routine / coach type": {
    yes: "Yes",
    no: "No",
  },
  "Training program available": {
    yes: "Yes",
    no: "No",
  },
};

function normalizeRawString(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.replace(/[._]+/g, " ");
}

function canonicalKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u2013\u2014-]+/g, "_")
    .replace(/[.\s/]+/g, "_")
    .replace(/__+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function mapLabelToMapKey(fieldLabel: string): string {
  if (fieldLabel === "Coaching routine & coach type") {
    return "Coaching routine / coach type";
  }
  return fieldLabel;
}

export function formatJobPostingFieldDisplayValue(
  fieldLabel: string,
  value: string | null | undefined,
): string {
  if (value == null || value === "") return "";
  const labelKey = mapLabelToMapKey(fieldLabel);
  const map = valueLabelMaps[labelKey];
  if (!map) return String(value).trim();

  const parts = parseMultiSelect(value);
  if (parts.length === 0) return "";

  return parts
    .map((part) => {
      const rawTrimmed = part.trim();
      if (!rawTrimmed) return "";
      const normalizedKey = canonicalKey(rawTrimmed);
      return (
        map[normalizedKey] ??
        map[rawTrimmed.toLowerCase()] ??
        normalizeRawString(rawTrimmed)
      );
    })
    .filter((p) => p.length > 0)
    .join(", ");
}
