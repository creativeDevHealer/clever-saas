"use client";

import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { CalendarDays, Circle, MapPin, Users, X } from "lucide-react";

import { AGENT_MSG_KEY, type EmployerPosting } from "./ads-types";
import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
} from "@/lib/matching-criteria";

type EmployerJobPostingViewModalProps = {
  open: boolean;
  posting: EmployerPosting | null;
  onClose: () => void;
  loading?: boolean;
};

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

function formatDate(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB").format(date);
}

function formatSalary(value: number | null): string {
  if (!value) return "-";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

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

function mapSingleValueToLabel(
  raw: string,
  tAds: ReturnType<typeof useTranslations>,
  tm: ReturnType<typeof useTranslations>,
  label?: string,
): string {
  const rawTrimmed = raw.trim();
  if (!rawTrimmed) return "";
  const normalizedKey = canonicalKey(rawTrimmed);
  if (label === "Agent type") {
    const key = normalizedKey as keyof typeof AGENT_MSG_KEY;
    if (key in AGENT_MSG_KEY) return tAds(AGENT_MSG_KEY[key]);
  }
  if (label === "Lead origin" || label === "Lead types") {
    return tm(`leadOrigin.${normalizedKey}` as never);
  }
  if (label && valueLabelMaps[label]) {
    return (
      valueLabelMaps[label][normalizedKey] ??
      valueLabelMaps[label][rawTrimmed.toLowerCase()] ??
      normalizeRawString(rawTrimmed)
    );
  }
  return normalizeRawString(rawTrimmed);
}

function formatDisplayValue(
  value: unknown,
  tAds: ReturnType<typeof useTranslations>,
  tm: ReturnType<typeof useTranslations>,
  label?: string,
): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") {
    const normalized = normalizeRawString(value);
    if (!normalized || normalized === "-") return "";
    if (normalized.includes(",")) {
      return normalized
        .split(",")
        .map((part) => mapSingleValueToLabel(part, tAds, tm, label))
        .filter((part) => part.length > 0)
        .join(", ");
    }
    return mapSingleValueToLabel(normalized, tAds, tm, label);
  }
  if (Array.isArray(value)) {
    const parts = value
      .map((item) => formatDisplayValue(item, tAds, tm, label))
      .filter((item) => item.length > 0);
    return parts.join(", ");
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

function hasDisplayValue(
  value: unknown,
  tAds: ReturnType<typeof useTranslations>,
  tm: ReturnType<typeof useTranslations>,
  label?: string,
): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return formatDisplayValue(value, tAds, tm, label).length > 0;
  }
  if (Array.isArray(value)) return value.some((item) => hasDisplayValue(item, tAds, tm, label));
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some((item) => hasDisplayValue(item, tAds, tm, label));
  }
  return false;
}

type ViewField = { label: string; value: unknown; kind: "short" | "long" };

function Field({
  label,
  value,
  kind,
  tAds,
  tm,
}: ViewField & { tAds: ReturnType<typeof useTranslations>; tm: ReturnType<typeof useTranslations> }) {
  if (!hasDisplayValue(value, tAds, tm, label)) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p
        className={`mt-1 break-words text-sm font-medium text-slate-800 ${kind === "long" ? "whitespace-pre-wrap" : ""
          }`}
      >
        {formatDisplayValue(value, tAds, tm, label)}
      </p>
    </div>
  );
}

function FieldSection({
  title,
  fields,
  tAds,
  tm,
}: {
  title: string;
  fields: ViewField[];
  tAds: ReturnType<typeof useTranslations>;
  tm: ReturnType<typeof useTranslations>;
}) {
  const visibleLongFields = fields.filter(
    (field) => field.kind === "long" && hasDisplayValue(field.value, tAds, tm, field.label),
  );
  const visibleShortFields = fields.filter(
    (field) => field.kind === "short" && hasDisplayValue(field.value, tAds, tm, field.label),
  );

  if (visibleLongFields.length === 0 && visibleShortFields.length === 0) return null;

  return (
    <section className="mb-6">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <div className="mt-3 space-y-3">
        {visibleLongFields.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {visibleLongFields.map((field) => (
              <Field key={field.label} {...field} tAds={tAds} tm={tm} />
            ))}
          </div>
        ) : null}
        {visibleShortFields.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleShortFields.map((field) => (
              <Field key={field.label} {...field} tAds={tAds} tm={tm} />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function EmployerJobPostingViewModal({
  open,
  posting,
  onClose,
  loading = false,
}: EmployerJobPostingViewModalProps) {
  const t = useTranslations("employerJobView");
  const tAds = useTranslations("employerAds");
  const tm = useTranslations("matchingCriteria");

  const statusLabelMap = useMemo(
    (): Record<EmployerPosting["status"], string> => ({
      draft: t("statusDraft"),
      pending_payment: t("statusPending"),
      live: t("statusLive"),
      closed: t("statusClosed"),
      expired: t("statusExpired"),
    }),
    [t],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, open]);

  const optionalEntries = useMemo(() => {
    if (!posting?.optionalFieldsJson) return [] as Array<[string, unknown]>;
    try {
      const parsed = JSON.parse(posting.optionalFieldsJson) as Record<string, unknown>;
      return Object.entries(parsed).filter(([, value]) => hasDisplayValue(value, tAds, tm));
    } catch {
      return hasDisplayValue(posting.optionalFieldsJson, tAds, tm)
        ? [["optionalFieldsJson", posting.optionalFieldsJson]]
        : [];
    }
  }, [posting?.optionalFieldsJson, tAds, tm]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-view-modal-title"
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_28px_80px_rgba(15,23,42,0.35)]"
        onClick={(event) => event.stopPropagation()}
        dir="rtl"
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <h2 id="job-view-modal-title" className="text-2xl font-semibold text-slate-900">
              {loading ? <span className="inline-block h-7 w-72 max-w-full rounded bg-slate-200 animate-pulse" /> : posting?.title}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {loading ? (
                <>
                  <span className="inline-flex h-6 w-28 rounded-full bg-slate-200 animate-pulse" />
                  <span className="inline-flex h-6 w-32 rounded-full bg-slate-200 animate-pulse" />
                  <span className="inline-flex h-6 w-40 rounded-full bg-slate-200 animate-pulse" />
                </>
              ) : posting ? (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                    <Circle className="h-2.5 w-2.5 fill-current text-[#12B29C]" />
                    {statusLabelMap[posting.status]}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF3FF] px-3 py-1 font-semibold text-[#4B62D6]">
                    <Users className="h-3.5 w-3.5" />
                    {posting.applicants === 1
                      ? t("applicantOne", { count: posting.applicants })
                      : t("applicants", { count: posting.applicants })}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {t("published", { date: formatDate(posting.publishedAt) })}
                  </span>
                </>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label={t("close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto px-6 py-5">
          {loading ? (
            <div className="space-y-5 animate-pulse">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="h-5 w-32 rounded bg-slate-200" />
                <div className="mt-4 space-y-2">
                  <div className="h-4 w-full rounded bg-slate-200" />
                  <div className="h-4 w-11/12 rounded bg-slate-200" />
                  <div className="h-4 w-10/12 rounded bg-slate-200" />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="h-14 rounded-xl bg-slate-200" />
                  <div className="h-14 rounded-xl bg-slate-200" />
                  <div className="h-14 rounded-xl bg-slate-200" />
                  <div className="h-14 rounded-xl bg-slate-200" />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="h-5 w-44 rounded bg-slate-200" />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="h-14 rounded-xl bg-slate-200" />
                  <div className="h-14 rounded-xl bg-slate-200" />
                  <div className="h-14 rounded-xl bg-slate-200" />
                  <div className="h-14 rounded-xl bg-slate-200" />
                </div>
              </div>
            </div>
          ) : !posting ? (
            <p className="py-10 text-center text-sm text-slate-600">{t("loadError")}</p>
          ) : (
            <>
              <FieldSection
                title={t("sectionOverview")}
                tAds={tAds}
                tm={tm}
                fields={[
                  { label: "Description", value: posting.description, kind: "long" },
                  { label: "Ad visibility", value: posting.adVisibility, kind: "short" },
                  { label: "Created at", value: formatDate(posting.createdAt), kind: "short" },
                  { label: "Missing criteria", value: posting.missingMandatoryCriteria.join(", "), kind: "short" },
                ]}
              />

              <FieldSection
                title={t("sectionRole")}
                tAds={tAds}
                tm={tm}
                fields={[
                  { label: "Key responsibilities", value: posting.keyResponsibilities, kind: "long" },
                  { label: "Minimum requirements", value: posting.minimumRequirements, kind: "long" },
                  { label: "Required experience", value: posting.requiredExperience, kind: "short" },
                  { label: "Agent type", value: posting.rawAgentType ?? posting.agentType, kind: "short" },
                  { label: "Sales interaction format", value: posting.salesInteractionFormat, kind: "short" },
                  { label: "Employment type", value: posting.employmentType, kind: "short" },
                  { label: "Employment scope", value: posting.employmentScope, kind: "short" },
                  { label: "Days / working hours", value: posting.daysWorkingHoursRange, kind: "short" },
                  { label: "Availability", value: posting.availability, kind: "short" },
                ]}
              />

              <FieldSection
                title={t("sectionMarket")}
                tAds={tAds}
                tm={tm}
                fields={[
                  { label: "Job region", value: posting.jobRegion, kind: "short" },
                  { label: "Work location / city", value: posting.workLocation ?? posting.city, kind: "short" },
                  { label: "Geographic focus", value: posting.geographicFocus, kind: "short" },
                  { label: "Languages (required)", value: posting.languagesRequired, kind: "short" },
                  { label: "Languages", value: posting.languages, kind: "short" },
                  { label: "Customer types", value: posting.customerTypes, kind: "short" },
                  { label: "Lead origin", value: posting.leadOrigin, kind: "short" },
                  { label: "Lead types", value: posting.leadTypes, kind: "short" },
                  { label: "Products / services sold", value: posting.productsServicesSold, kind: "short" },
                ]}
              />

              <FieldSection
                title={t("sectionCompensation")}
                tAds={tAds}
                tm={tm}
                fields={[
                  { label: "Base salary", value: formatSalary(posting.baseSalary), kind: "short" },
                  {
                    label: "Average total compensation",
                    value: formatSalary(posting.averageTotalCompensation),
                    kind: "short",
                  },
                  {
                    label: "Maximum total compensation",
                    value: formatSalary(posting.maximumTotalCompensation),
                    kind: "short",
                  },
                  { label: "Total salary", value: formatSalary(posting.totalSalary), kind: "short" },
                  { label: "Average deal size", value: posting.averageDealSize, kind: "short" },
                  { label: "Average tenure (sales reps)", value: posting.averageTenureSalesReps, kind: "short" },
                  { label: "Sales department size", value: posting.salesDepartmentSize, kind: "short" },
                  { label: "Sales department tenure", value: posting.salesDepartmentTenure, kind: "short" },
                  { label: "Sales manager tenure", value: posting.salesManagerTenure, kind: "short" },
                  { label: "Company tenure", value: posting.companyTenure, kind: "short" },
                  { label: "Training program available", value: posting.trainingProgramAvailable, kind: "short" },
                  { label: "Training duration", value: posting.trainingProgramDuration, kind: "short" },
                ]}
              />

              <FieldSection
                title={t("sectionMethodology")}
                tAds={tAds}
                tm={tm}
                fields={[
                  { label: "Sales methodology", value: posting.salesMethodology, kind: "short" },
                  { label: "KPIs / measurements", value: posting.kpisMeasurements, kind: "short" },
                  { label: "Sales rep benefits / perks", value: posting.salesRepBenefitsPerks, kind: "long" },
                  { label: "Coaching routine / coach type", value: posting.coachingRoutineCoachType, kind: "short" },
                  { label: "Position scope", value: posting.positionScope, kind: "short" },
                  { label: "Interaction type", value: posting.interactionType, kind: "short" },
                ]}
              />

              {optionalEntries.length > 0 ? (
                <FieldSection
                  title={t("sectionOptionalJson")}
                  tAds={tAds}
                  tm={tm}
                  fields={optionalEntries.map(([key, value]) => ({ label: key, value, kind: "short" as const }))}
                />
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

