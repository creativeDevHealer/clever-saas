"use client";

import { useEffect, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calendar2, Edit, Profile2User, Status } from "@/lib/iconsax";
import { Rocket, X } from "lucide-react";

import { AGENT_MSG_KEY, type EmployerPosting } from "./ads-types";
import { translateCriterionList, translateCriterionValue } from "@/lib/matching-criteria-labels";

const CRITERION_LIST_GROUP_BY_FIELD: Partial<Record<string, string>> = {
  salesInteractionFormat: "salesFormat",
  jobRegion: "jobRegion",
  geographicFocus: "jobRegion",
  languagesRequired: "language",
  languages: "language",
  customerTypes: "customerType",
  leadOrigin: "leadOrigin",
  leadTypes: "leadOrigin",
  employmentType: "employmentType",
  employmentScope: "employmentScope",
  requiredExperience: "requiredExperience",
  availability: "availability",
};

type EmployerJobPostingViewModalProps = {
  open: boolean;
  posting: EmployerPosting | null;
  onClose: () => void;
  /** Optional. When provided, an Edit button shows next to Close and
   *  fires this with the current posting's id. */
  onEdit?: (jobId: string) => void;
  /** Optional. When provided AND the posting is in draft/pending_payment,
   *  a Publish button shows next to Edit so the employer can publish
   *  without first opening the editor. */
  onPublish?: (jobId: string) => void;
  loading?: boolean;
};

type FormatCtx = {
  tm: ReturnType<typeof useTranslations<"matchingCriteria">>;
  tAds: ReturnType<typeof useTranslations<"employerAds">>;
  tView: ReturnType<typeof useTranslations<"employerJobView">>;
  tJobPosting: ReturnType<typeof useTranslations<"jobPostingEditor">>;
  locale: string;
};

function safeTViewLabel(tView: FormatCtx["tView"], key: string): string {
  try {
    return tView(key as Parameters<typeof tView>[0]);
  } catch {
    return key;
  }
}

function formatDate(value: string | null, locale: string): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  const loc = locale === "he" ? "he-IL" : "en-GB";
  return new Intl.DateTimeFormat(loc).format(date);
}

function formatSalary(value: number | null, locale: string): string {
  if (!value) return "-";
  const loc = locale === "he" ? "he-IL" : "en-GB";
  return new Intl.NumberFormat(loc, {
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
  fieldKey: string,
  ctx: FormatCtx,
): string {
  const rawTrimmed = raw.trim();
  if (!rawTrimmed) return "";
  const normalizedKey = canonicalKey(rawTrimmed);

  if (fieldKey === "agentType") {
    const key = normalizedKey as keyof typeof AGENT_MSG_KEY;
    if (key in AGENT_MSG_KEY) return ctx.tAds(AGENT_MSG_KEY[key]);
  }

  if (fieldKey === "leadOrigin" || fieldKey === "leadTypes") {
    return translateCriterionValue(ctx.tm, "leadOrigin", rawTrimmed);
  }

  if (fieldKey === "requiredExperience") {
    return translateCriterionValue(ctx.tm, "requiredExperience", rawTrimmed);
  }
  if (fieldKey === "salesInteractionFormat") {
    return translateCriterionValue(ctx.tm, "salesFormat", rawTrimmed);
  }
  if (fieldKey === "employmentType") {
    return translateCriterionValue(ctx.tm, "employmentType", rawTrimmed);
  }
  if (fieldKey === "employmentScope") {
    return translateCriterionValue(ctx.tm, "employmentScope", rawTrimmed);
  }
  if (fieldKey === "jobRegion" || fieldKey === "geographicFocus") {
    return translateCriterionValue(ctx.tm, "jobRegion", rawTrimmed);
  }
  if (fieldKey === "languagesRequired" || fieldKey === "languages") {
    return translateCriterionValue(ctx.tm, "language", rawTrimmed);
  }
  if (fieldKey === "customerTypes") {
    return translateCriterionValue(ctx.tm, "customerType", rawTrimmed);
  }
  if (fieldKey === "availability") {
    return translateCriterionValue(ctx.tm, "availability", rawTrimmed);
  }
  if (fieldKey === "salesRepBenefitsPerks") {
    // Free-text textarea on the editor — show whatever the employer typed verbatim.
    return rawTrimmed;
  }

  if (fieldKey === "adVisibility") {
    if (rawTrimmed === "Public") return ctx.tJobPosting("adVisibilityPublic");
    if (rawTrimmed === "Anonymous") return ctx.tJobPosting("adVisibilityAnonymous");
    return rawTrimmed;
  }

  if (fieldKey === "daysWorkingHours") {
    return safeTViewLabel(ctx.tView, `daysWorkingHours.${normalizedKey}`) || normalizeRawString(rawTrimmed);
  }
  if (fieldKey === "salesMethodology") {
    return safeTViewLabel(ctx.tView, `salesMethodology.${normalizedKey}`) || normalizeRawString(rawTrimmed);
  }
  if (fieldKey === "kpisMeasurements") {
    return safeTViewLabel(ctx.tView, `kpis.${normalizedKey}`) || normalizeRawString(rawTrimmed);
  }
  if (fieldKey === "coachingRoutineCoachType" || fieldKey === "trainingProgramAvailable") {
    const k = normalizedKey.toLowerCase();
    if (k === "yes" || k === "no") {
      return fieldKey === "coachingRoutineCoachType"
        ? safeTViewLabel(ctx.tView, `coaching.${k}`)
        : safeTViewLabel(ctx.tView, `trainingProgram.${k}`);
    }
    return normalizeRawString(rawTrimmed);
  }

  return normalizeRawString(rawTrimmed);
}

function formatDisplayValue(value: unknown, fieldKey: string, ctx: FormatCtx): string {
  if (value === null || value === undefined) return "";
  if (fieldKey === "optionalJsonRaw") {
    if (typeof value === "boolean") return value ? ctx.tView("yes") : ctx.tView("no");
    if (typeof value === "number") return String(value);
    if (typeof value === "string") return value;
    if (Array.isArray(value)) {
      return value.map((v) => formatDisplayValue(v, "optionalJsonRaw", ctx)).join(", ");
    }
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  if (typeof value === "boolean") {
    return value ? ctx.tView("yes") : ctx.tView("no");
  }
  if (typeof value === "number") {
    if (
      fieldKey === "baseSalary" ||
      fieldKey === "averageTotalCompensation" ||
      fieldKey === "maximumTotalCompensation" ||
      fieldKey === "totalSalary"
    ) {
      return formatSalary(value, ctx.locale);
    }
    return String(value);
  }
  if (typeof value === "string") {
    if (fieldKey === "createdAt") {
      return formatDate(value, ctx.locale);
    }
    if (fieldKey === "salesRepBenefitsPerks") {
      // Free-text textarea on the editor — show whatever the employer typed verbatim.
      return value;
    }
    const listGroup = CRITERION_LIST_GROUP_BY_FIELD[fieldKey];
    if (listGroup) {
      return translateCriterionList(ctx.tm, listGroup, value);
    }
    if (fieldKey === "missingCriteria") {
      const parts = value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!parts.length) return "";
      return parts.map((key) => safeTViewLabel(ctx.tView, `labels.${key}`)).join(", ");
    }
    const normalized = normalizeRawString(value);
    if (!normalized || normalized === "-") return "";
    if (normalized.includes(",")) {
      return normalized
        .split(",")
        .map((part) => mapSingleValueToLabel(part, fieldKey, ctx))
        .filter((part) => part.length > 0)
        .join(", ");
    }
    return mapSingleValueToLabel(normalized, fieldKey, ctx);
  }
  if (Array.isArray(value)) {
    if (fieldKey === "missingCriteria") {
      return [...value]
        .map((v) => String(v).trim())
        .filter(Boolean)
        .map((key) => safeTViewLabel(ctx.tView, `labels.${key}`))
        .join(", ");
    }
    const parts = value
      .map((item) => formatDisplayValue(item, fieldKey, ctx))
      .filter((item) => item.length > 0);
    return parts.join(", ");
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

function hasDisplayValue(value: unknown, fieldKey: string, ctx: FormatCtx): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return formatDisplayValue(value, fieldKey, ctx).length > 0;
  }
  if (Array.isArray(value)) return value.some((item) => hasDisplayValue(item, fieldKey, ctx));
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some((item) =>
      hasDisplayValue(item, fieldKey, ctx),
    );
  }
  return false;
}

type ViewField = {
  fieldKey: string;
  value: unknown;
  kind: "short" | "long";
  displayLabel?: string;
};

function Field({
  fieldKey,
  displayLabel,
  value,
  kind,
  tView,
  ctx,
}: ViewField & { tView: ReturnType<typeof useTranslations<"employerJobView">>; ctx: FormatCtx }) {
  if (!hasDisplayValue(value, fieldKey, ctx)) return null;

  const label = displayLabel ?? safeTViewLabel(tView, `labels.${fieldKey}`);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p
        className={`mt-1 break-words text-sm font-medium text-slate-800 ${kind === "long" ? "whitespace-pre-wrap" : ""
          }`}
      >
        {formatDisplayValue(value, fieldKey, ctx)}
      </p>
    </div>
  );
}

function FieldSection({
  title,
  fields,
  tView,
  ctx,
}: {
  title: string;
  fields: ViewField[];
  tView: ReturnType<typeof useTranslations<"employerJobView">>;
  ctx: FormatCtx;
}) {
  const visibleLongFields = fields.filter(
    (field) => field.kind === "long" && hasDisplayValue(field.value, field.fieldKey, ctx),
  );
  const visibleShortFields = fields.filter(
    (field) => field.kind === "short" && hasDisplayValue(field.value, field.fieldKey, ctx),
  );

  if (visibleLongFields.length === 0 && visibleShortFields.length === 0) return null;

  return (
    <section className="mb-6">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <div className="mt-3 space-y-3">
        {visibleLongFields.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {visibleLongFields.map((field) => (
              <Field key={field.displayLabel ?? field.fieldKey} {...field} tView={tView} ctx={ctx} />
            ))}
          </div>
        ) : null}
        {visibleShortFields.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleShortFields.map((field) => (
              <Field key={field.displayLabel ?? field.fieldKey} {...field} tView={tView} ctx={ctx} />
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
  onEdit,
  onPublish,
  loading = false,
}: EmployerJobPostingViewModalProps) {
  const tView = useTranslations("employerJobView");
  const tAds = useTranslations("employerAds");
  const tm = useTranslations("matchingCriteria");
  const tJobPosting = useTranslations("jobPostingEditor");
  const locale = useLocale();

  const ctx = useMemo<FormatCtx>(
    () => ({ tm, tAds, tView, tJobPosting, locale }),
    [tm, tAds, tView, tJobPosting, locale],
  );

  const statusLabelMap = useMemo(
    (): Record<EmployerPosting["status"], string> => ({
      draft: tView("statusDraft"),
      pending_payment: tView("statusPending"),
      live: tView("statusLive"),
      closed: tView("statusClosed"),
      expired: tView("statusExpired"),
    }),
    [tView],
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
      return Object.entries(parsed).filter(([, value]) =>
        hasDisplayValue(value, "optionalJsonRaw", ctx),
      );
    } catch {
      return hasDisplayValue(posting.optionalFieldsJson, "optionalJsonRaw", ctx)
        ? [["optionalFieldsJson", posting.optionalFieldsJson]]
        : [];
    }
  }, [posting?.optionalFieldsJson, ctx]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-stretch justify-center bg-slate-950/55 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-view-modal-title"
    >
      <div
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-[0_28px_80px_rgba(15,23,42,0.35)] sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-3xl sm:border sm:border-slate-200"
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
                    <Status className="h-2.5 w-2.5 fill-current text-[#12B29C]" />
                    {statusLabelMap[posting.status]}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF3FF] px-3 py-1 font-semibold text-[#4B62D6]">
                    <Profile2User className="h-3.5 w-3.5" />
                    {posting.applicants === 1
                      ? tView("applicantOne", { count: posting.applicants })
                      : tView("applicants", { count: posting.applicants })}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600">
                    <Calendar2 className="h-3.5 w-3.5" />
                    {tView("published", { date: formatDate(posting.publishedAt, locale) })}
                  </span>
                </>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onPublish && posting && (posting.status === "draft" || posting.status === "pending_payment") ? (
              <button
                type="button"
                onClick={() => onPublish(posting.id)}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#2146f5] px-4 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
              >
                <Rocket className="h-4 w-4" aria-hidden />
                {tAds("publish")}
              </button>
            ) : null}
            {onEdit && posting ? (
              <button
                type="button"
                onClick={() => onEdit(posting.id)}
                className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-sm transition cursor-pointer ${
                  onPublish && posting && (posting.status === "draft" || posting.status === "pending_payment")
                    ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    : "bg-[#2146f5] text-white hover:brightness-110"
                }`}
              >
                <Edit className="h-4 w-4" aria-hidden />
                {tView("edit")}
              </button>
            ) : null}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label={tView("close")}
          >
            <X className="h-5 w-5" />
          </button>
          </div>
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
            <p className="py-10 text-center text-sm text-slate-600">{tView("loadError")}</p>
          ) : (
            <>
              <FieldSection
                title={tView("sectionOverview")}
                tView={tView}
                ctx={ctx}
                fields={[
                  { fieldKey: "description", value: posting.description, kind: "long" },
                  { fieldKey: "adVisibility", value: posting.adVisibility, kind: "short" },
                  { fieldKey: "createdAt", value: posting.createdAt, kind: "short" },
                  { fieldKey: "missingCriteria", value: posting.missingMandatoryCriteria, kind: "short" },
                ]}
              />

              <FieldSection
                title={tView("sectionRole")}
                tView={tView}
                ctx={ctx}
                fields={[
                  { fieldKey: "keyResponsibilities", value: posting.keyResponsibilities, kind: "long" },
                  { fieldKey: "minimumRequirements", value: posting.minimumRequirements, kind: "long" },
                  { fieldKey: "requiredExperience", value: posting.requiredExperience, kind: "short" },
                  { fieldKey: "agentType", value: posting.rawAgentType ?? posting.agentType, kind: "short" },
                  { fieldKey: "salesInteractionFormat", value: posting.salesInteractionFormat, kind: "short" },
                  { fieldKey: "employmentType", value: posting.employmentType, kind: "short" },
                  { fieldKey: "employmentScope", value: posting.employmentScope, kind: "short" },
                  { fieldKey: "daysWorkingHours", value: posting.daysWorkingHoursRange, kind: "short" },
                  { fieldKey: "availability", value: posting.availability, kind: "short" },
                ]}
              />

              <FieldSection
                title={tView("sectionMarket")}
                tView={tView}
                ctx={ctx}
                fields={[
                  { fieldKey: "jobRegion", value: posting.jobRegion, kind: "short" },
                  { fieldKey: "workLocation", value: posting.workLocation ?? posting.city, kind: "short" },
                  { fieldKey: "geographicFocus", value: posting.geographicFocus, kind: "short" },
                  { fieldKey: "languagesRequired", value: posting.languagesRequired, kind: "short" },
                  { fieldKey: "languages", value: posting.languages, kind: "short" },
                  { fieldKey: "customerTypes", value: posting.customerTypes, kind: "short" },
                  { fieldKey: "leadOrigin", value: posting.leadOrigin, kind: "short" },
                  { fieldKey: "leadTypes", value: posting.leadTypes, kind: "short" },
                  { fieldKey: "productsServicesSold", value: posting.productsServicesSold, kind: "short" },
                ]}
              />

              <FieldSection
                title={tView("sectionCompensation")}
                tView={tView}
                ctx={ctx}
                fields={[
                  { fieldKey: "baseSalary", value: posting.baseSalary, kind: "short" },
                  { fieldKey: "averageTotalCompensation", value: posting.averageTotalCompensation, kind: "short" },
                  { fieldKey: "maximumTotalCompensation", value: posting.maximumTotalCompensation, kind: "short" },
                  { fieldKey: "totalSalary", value: posting.totalSalary, kind: "short" },
                  { fieldKey: "averageDealSize", value: posting.averageDealSize, kind: "short" },
                  { fieldKey: "averageTenureSalesReps", value: posting.averageTenureSalesReps, kind: "short" },
                  { fieldKey: "salesDepartmentSize", value: posting.salesDepartmentSize, kind: "short" },
                  { fieldKey: "salesDepartmentTenure", value: posting.salesDepartmentTenure, kind: "short" },
                  { fieldKey: "salesManagerTenure", value: posting.salesManagerTenure, kind: "short" },
                  { fieldKey: "companyTenure", value: posting.companyTenure, kind: "short" },
                  { fieldKey: "trainingProgramAvailable", value: posting.trainingProgramAvailable, kind: "short" },
                  { fieldKey: "trainingDuration", value: posting.trainingProgramDuration, kind: "short" },
                ]}
              />

              <FieldSection
                title={tView("sectionMethodology")}
                tView={tView}
                ctx={ctx}
                fields={[
                  { fieldKey: "salesMethodology", value: posting.salesMethodology, kind: "short" },
                  { fieldKey: "kpisMeasurements", value: posting.kpisMeasurements, kind: "short" },
                  { fieldKey: "salesRepBenefitsPerks", value: posting.salesRepBenefitsPerks, kind: "long" },
                  { fieldKey: "coachingRoutineCoachType", value: posting.coachingRoutineCoachType, kind: "short" },
                  { fieldKey: "positionScope", value: posting.positionScope, kind: "short" },
                  { fieldKey: "interactionType", value: posting.interactionType, kind: "short" },
                ]}
              />

              {optionalEntries.length > 0 ? (
                <FieldSection
                  title={tView("sectionOptionalJson")}
                  tView={tView}
                  ctx={ctx}
                  fields={optionalEntries.map(([key, value]) => ({
                    fieldKey: "optionalJsonRaw",
                    displayLabel: key,
                    value,
                    kind: "short" as const,
                  }))}
                />
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
