"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown2, MagicStar, TickSquare } from "@/lib/iconsax";
import { Loader2, Rocket, X } from "lucide-react";
import { toast } from "sonner";
import { useFormik } from "formik";
import * as Yup from "yup";

import type { EmployerJobPostingPayload, EmployerPosting } from "./ads-types";
import BuyPostsDialog from "./BuyPostsDialog";
import PublishPriceButton, { usePublishCreditStatus } from "./PublishPriceButton";
import { Autocomplete } from "@/app/components/Autocomplete";
import HelpHint from "@/app/components/HelpHint";
import RequiredAsterisk from "@/app/components/RequiredAsterisk";
import RequiredFieldsHint from "@/app/components/RequiredFieldsHint";
import { getIsraeliCityAutocompleteOptions } from "@/lib/israeli-cities";
import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";

export type { EmployerJobPostingPayload } from "./ads-types";

type EmployerJobPostingEditorProps = {
  open: boolean;
  mode: "create" | "edit";
  initialPosting?: EmployerPosting | null;
  submitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (payload: EmployerJobPostingPayload & { status?: "DRAFT" }) => Promise<string | null>;
  onPublish?: (postingId: string, durationWeeks?: 2 | 4) => Promise<void>;
};

const DAYS_WORKING_HOURS_VALUES = [
  "sunday_thursday",
  "sunday_friday",
  "monday_friday",
  "alternating_saturdays",
  "alternating_fridays",
  "9-18",
  "9-17",
  "10-18",
  "8-17",
  "morning_shift",
  "evening_shift",
  "flexible_hours",
] as const;

const KPI_MEASUREMENT_VALUES = [
  "conversion_rate",
  "monthly_sales_targets",
  "daily_sales_targets",
  "daily_call_volume",
  "average_call_duration",
  "deal_cancellation_rate",
  "number_of_meetings_scheduled",
  "number_of_meetings_completed",
  "number_of_leads_in_pipeline",
  "number_of_quotes_proposals_sent",
  "customer_satisfaction",
  "other",
] as const;

const SALES_METHODOLOGY_VALUES = ["empathetic", "assertive", "flexible"] as const;

function dayHoursTranslationKey(value: string) {
  return value.replace(/-/g, "_");
}

type FormState = {
  title: string;
  description: string;
  requiredExperience: string;
  adVisibility: string;
  adDuration: string;
  minimumRequirements: string;
  jobRegion: string;
  salesInteractionFormat: string;
  employmentScope: string;
  languagesRequired: string[];
  employmentType: string;
  customerTypes: string[];
  leadOrigin: string[];
  baseSalary: string;
  averageTotalCompensation: string;
  hideBaseSalary: boolean;
  hideAverageTotalCompensation: boolean;
  keyResponsibilities: string;
  workLocation: string;
  daysWorkingHoursRange: string[];
  productsServicesSold: string;
  averageTenureSalesReps: string;
  averageDealSize: string;
  maximumTotalCompensation: string;
  trainingProgramAvailable: string;
  trainingProgramDuration: string;
  salesDepartmentTenure: string;
  salesDepartmentSize: string;
  salesManagerTenure: string;
  companyTenure: string;
  salesMethodology: string;
  salesRepBenefitsPerks: string;
  kpisMeasurements: string[];
  coachingRoutineCoachType: string;
};

const emptyState: FormState = {
  title: "",
  description: "",
  requiredExperience: "",
  adVisibility: "",
  adDuration: "",
  minimumRequirements: "",
  jobRegion: "",
  salesInteractionFormat: "",
  employmentScope: "",
  languagesRequired: [],
  employmentType: "",
  customerTypes: [],
  leadOrigin: [],
  baseSalary: "",
  averageTotalCompensation: "",
  hideBaseSalary: false,
  hideAverageTotalCompensation: false,
  keyResponsibilities: "",
  workLocation: "",
  daysWorkingHoursRange: [],
  productsServicesSold: "",
  averageTenureSalesReps: "",
  averageDealSize: "",
  maximumTotalCompensation: "",
  trainingProgramAvailable: "",
  trainingProgramDuration: "",
  salesDepartmentTenure: "",
  salesDepartmentSize: "",
  salesManagerTenure: "",
  companyTenure: "",
  salesMethodology: "",
  salesRepBenefitsPerks: "",
  kpisMeasurements: [],
  coachingRoutineCoachType: "",
};

function hasText(value: string) {
  return value.trim().length > 0;
}

/**
 * Parse a salary input (commas allowed) into a non-negative integer or
 * null when the field is empty / unparseable. Per the May-2026 PRD
 * addendum, both salary fields are now optional — null means
 * "employer left it empty" and the matching engine treats the job as
 * ineligible for system recommendations.
 */
function parseSalaryToInt(raw: string): number | null {
  if (!hasText(raw)) return null;
  const num = Number(raw.replace(/,/g, "").trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

const TRAINING_PROGRAM_AVAILABLE_STANDARD = new Set(["", "Yes", "No"]);

function normalizeTrainingProgramAvailableInput(value: string | null | undefined): string {
  if (value == null) return "";
  const s = String(value).trim();
  if (!s) return "";
  const lower = s.toLowerCase();
  if (lower === "yes" || lower === "y") return "Yes";
  if (lower === "no" || lower === "n") return "No";
  return s;
}

function createJobPostingValidationSchema(tv: (key: string) => string) {
  return Yup.object({
    title: Yup.string().required(tv("validationTitleRequired")).min(2, tv("validationTitleMin")),
    description: Yup.string().nullable(),
    requiredExperience: Yup.string().required(tv("validationRequiredExperience")),
    adVisibility: Yup.string().required(tv("validationAdVisibility")),
    adDuration: Yup.string().required(tv("validationAdDuration")),
    // Optional in both views — the advanced flow should not force fields
    // beyond the 10 matching criteria. Employers can type here to add
    // context but aren't blocked if they don't.
    minimumRequirements: Yup.string().nullable(),
    jobRegion: Yup.string().required(tv("validationJobRegion")),
    salesInteractionFormat: Yup.string().required(tv("validationSalesFormat")),
    employmentScope: Yup.string().required(tv("validationEmploymentScope")),
    languagesRequired: Yup.array().of(Yup.string()).min(1, tv("validationLanguagesMin")),
    employmentType: Yup.string().required(tv("validationEmploymentType")),
    customerTypes: Yup.array().of(Yup.string()).min(1, tv("validationCustomerTypesMin")),
    leadOrigin: Yup.array().of(Yup.string()).min(1, tv("validationLeadOriginMin")),
    // Both salary fields are OPTIONAL per the May-2026 PRD addendum.
    // Leaving them empty is allowed (the publish flow surfaces a
    // "no recommendations will be generated" warning). When provided,
    // both must be non-negative numbers, and avg total comp must be
    // >= base salary.
    hideBaseSalary: Yup.boolean(),
    hideAverageTotalCompensation: Yup.boolean(),
    baseSalary: Yup.string()
      .nullable()
      .test("is-number", tv("validationBaseSalaryNumber"), (value) => {
        if (!value || !value.trim()) return true;
        const num = Number(value.replace(/,/g, "").trim());
        return Number.isFinite(num) && num >= 0;
      }),
    averageTotalCompensation: Yup.string()
      .nullable()
      .test("is-number", tv("validationAvgCompNumber"), (value) => {
        if (!value || !value.trim()) return true;
        const num = Number(value.replace(/,/g, "").trim());
        return Number.isFinite(num) && num >= 0;
      })
      .test("greater-than-base", tv("validationAvgCompGteBase"), function (value) {
        const baseSalary = this.parent.baseSalary;
        if (!value || !baseSalary) return true;
        const avgComp = Number(value.replace(/,/g, "").trim());
        const base = Number(baseSalary.replace(/,/g, "").trim());
        if (!Number.isFinite(avgComp) || !Number.isFinite(base)) return true;
        return avgComp >= base;
      }),
    keyResponsibilities: Yup.string().nullable(),
    workLocation: Yup.string().nullable(),
    daysWorkingHoursRange: Yup.array().of(Yup.string()).nullable(),
    productsServicesSold: Yup.string().nullable(),
    averageTenureSalesReps: Yup.string().nullable(),
    averageDealSize: Yup.string().nullable().test("is-number", tv("validationAvgDealSizeNumber"), (value) => {
      if (!value) return true;
      const num = Number(value.replace(/,/g, "").trim());
      return Number.isFinite(num) && num >= 0;
    }),
    maximumTotalCompensation: Yup.string().nullable().test("is-number", tv("validationMaxTotalCompNumber"), (value) => {
      if (!value) return true;
      const num = Number(value.replace(/,/g, "").trim());
      return Number.isFinite(num) && num >= 0;
    }),
    trainingProgramAvailable: Yup.string().nullable(),
    trainingProgramDuration: Yup.string().nullable(),
    salesDepartmentTenure: Yup.string().nullable(),
    salesDepartmentSize: Yup.string().nullable(),
    salesManagerTenure: Yup.string().nullable(),
    companyTenure: Yup.string().nullable(),
    salesMethodology: Yup.string().nullable(),
    salesRepBenefitsPerks: Yup.string().nullable(),
    kpisMeasurements: Yup.array().of(Yup.string()).nullable(),
    coachingRoutineCoachType: Yup.string().nullable(),
  });
}

function focusFirstInvalidField(fieldOrder: string[], errors: Record<string, unknown>) {
  for (const name of fieldOrder) {
    if (!errors[name]) continue;
    const byName = document.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`);
    const byData = document.querySelector<HTMLElement>(`[data-form-field="${CSS.escape(name)}"]`);
    const el = byName ?? byData;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (byData) {
        const btn = el.querySelector<HTMLElement>("button[type='button']");
        (btn ?? el).focus({ preventScroll: true });
      } else {
        el.focus({ preventScroll: true });
      }
    }
    break;
  }
}

const ADVANCED_PUBLISH_FOCUS_ORDER = [
  "title",
  "requiredExperience",
  "adVisibility",
  "adDuration",
  "description",
  "keyResponsibilities",
  "minimumRequirements",
  "jobRegion",
  "daysWorkingHoursRange",
  "workLocation",
  "salesInteractionFormat",
  "employmentScope",
  "employmentType",
  "languagesRequired",
  "productsServicesSold",
  "customerTypes",
  "leadOrigin",
  "averageTenureSalesReps",
  "averageDealSize",
  "baseSalary",
  "averageTotalCompensation",
  "maximumTotalCompensation",
  "trainingProgramAvailable",
  "trainingProgramDuration",
  "salesDepartmentTenure",
  "salesDepartmentSize",
  "salesManagerTenure",
  "companyTenure",
  "salesMethodology",
  "coachingRoutineCoachType",
  "kpisMeasurements",
  "salesRepBenefitsPerks",
];

const ADVANCED_STEP_1_FIELDS = new Set([
  "title",
  "requiredExperience",
  "adVisibility",
  "adDuration",
  "description",
  "keyResponsibilities",
  "minimumRequirements",
]);
const ADVANCED_STEP_2_FIELDS = new Set([
  "jobRegion",
  "daysWorkingHoursRange",
  "workLocation",
  "salesInteractionFormat",
  "employmentScope",
  "employmentType",
  "languagesRequired",
]);
const ADVANCED_STEP_3_FIELDS = new Set([
  "productsServicesSold",
  "customerTypes",
  "leadOrigin",
  "averageTenureSalesReps",
  "averageDealSize",
  "baseSalary",
  "averageTotalCompensation",
  "maximumTotalCompensation",
]);

function getAdvancedStepForField(field: string): 1 | 2 | 3 | 4 {
  if (ADVANCED_STEP_1_FIELDS.has(field)) return 1;
  if (ADVANCED_STEP_2_FIELDS.has(field)) return 2;
  if (ADVANCED_STEP_3_FIELDS.has(field)) return 3;
  return 4;
}

/** When publishing from Advanced step 4, earlier steps may be unmounted — switch step then focus. */
function focusFirstInvalidFieldAdvanced(
  errors: Record<string, unknown>,
  currentStep: number,
  setCurrentStep: (n: number) => void,
) {
  for (const name of ADVANCED_PUBLISH_FOCUS_ORDER) {
    if (!errors[name]) continue;
    const targetStep = getAdvancedStepForField(name);
    const runFocus = () => focusFirstInvalidField([name], errors);
    if (targetStep !== currentStep) {
      setCurrentStep(targetStep);
      window.setTimeout(runFocus, 150);
    } else {
      runFocus();
    }
    break;
  }
}

/**
 * Regular (short) editor wizard — 2 steps so the form fits the modal
 * without long scrolling:
 *   1. The job itself: title, experience, sales role format, employment
 *      type, region + office city, salary.
 *   2. Requirements and publishing: description, employment scope,
 *      languages, customer types, lead origin, visibility, duration.
 * Order inside each list = on-screen order (used to focus the first
 * invalid field).
 */
const REGULAR_STEP_1_FIELDS = [
  "title",
  "requiredExperience",
  "salesInteractionFormat",
  "employmentType",
  "jobRegion",
  "workLocation",
  "baseSalary",
  "averageTotalCompensation",
];
const REGULAR_STEP_2_FIELDS = [
  "description",
  "employmentScope",
  "languagesRequired",
  "customerTypes",
  "leadOrigin",
  "adVisibility",
  "adDuration",
];
const REGULAR_FIELDS = [...REGULAR_STEP_1_FIELDS, ...REGULAR_STEP_2_FIELDS];

/** Like `focusFirstInvalidFieldAdvanced`, for the 2-step regular editor. */
function focusFirstInvalidFieldRegular(
  errors: Record<string, unknown>,
  currentStep: 1 | 2,
  setStep: (n: 1 | 2) => void,
) {
  const name = REGULAR_FIELDS.find((field) => errors[field]);
  if (!name) return;
  const targetStep: 1 | 2 = REGULAR_STEP_1_FIELDS.includes(name) ? 1 : 2;
  const runFocus = () => focusFirstInvalidField([name], errors);
  if (targetStep !== currentStep) {
    setStep(targetStep);
    window.setTimeout(runFocus, 150);
  } else {
    runFocus();
  }
}

function RequiredFieldLabel({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-sm font-medium text-slate-700 mt-0.5">{children}</span>
      <RequiredAsterisk className="text-sm font-semibold text-rose-500" />
      {hint ? <HelpHint hint={hint} className="ms-1" /> : null}
    </div>
  );
}

type AnimatedSelectProps = {
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  error?: boolean;
  formField?: string;
};

const DROPDOWN_OPEN_UP_THRESHOLD = 350;

function AnimatedSelect({
  value,
  options,
  onChange,
  placeholder,
  className = "",
  error = false,
  formField,
}: AnimatedSelectProps) {
  const t = useTranslations("jobPostingEditor");
  const placeholderText = placeholder ?? t("placeholderSelect");
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayValue = selectedOption?.label || placeholderText;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current && typeof window !== "undefined") {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
    setIsOpen(!isOpen);
  };

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      dir="rtl"
      data-form-field={formField}
    >
      <button
        type="button"
        onClick={handleToggle}
        className={`mt-2 flex h-11 w-full items-center justify-between rounded-xl border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"
          }`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <span className={selectedOption ? "text-slate-900" : "text-slate-500"}>
          {displayValue}
        </span>
        <ArrowDown2
          className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""
            }`}
        />
      </button>

      {shouldRender && (
        <div
          className={`absolute right-0 z-50 w-full max-h-60 overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible
            ? "translate-y-0 opacity-100"
            : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"
            }`}
          role="listbox"
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2.5 text-sm transition-colors ${selected
                  ? "bg-[#F4F7FF] text-slate-900 font-medium"
                  : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                role="option"
                aria-selected={selected}
              >
                <span>{option.label}</span>
                {selected && <TickSquare className="h-4 w-4 text-[#2146f5]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

type AnimatedMultiSelectProps = {
  value: string[];
  options: Array<{ value: string; label: string }>;
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
  error?: boolean;
  formField?: string;
};

function AnimatedMultiSelect({
  value,
  options,
  onChange,
  placeholder,
  className = "",
  error = false,
  formField,
}: AnimatedMultiSelectProps) {
  const t = useTranslations("jobPostingEditor");
  const placeholderText = placeholder ?? t("placeholderSelect");
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayValue =
    selectedOptions.length > 0
      ? selectedOptions.map((opt) => opt.label).join(", ")
      : placeholderText;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current && typeof window !== "undefined") {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
    setIsOpen(!isOpen);
  };

  const toggleOption = (optionValue: string) => {
    if (value.includes(optionValue)) {
      onChange(value.filter((v) => v !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      dir="rtl"
      data-form-field={formField}
    >
      <button
        type="button"
        onClick={handleToggle}
        dir="rtl"
        className={`mt-2 flex min-h-11 w-full min-w-0 flex-wrap items-center justify-start gap-1.5 rounded-xl border px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"
          }`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        title={displayValue}
      >
        {selectedOptions.length > 0 ? (
          selectedOptions.map((opt) => (
            <span
              key={opt.value}
              dir="rtl"
              className="inline-flex items-center gap-1 rounded-md bg-[#EEF1FF] px-2 py-0.5 text-xs font-medium text-[#2146f5]"
            >
              {opt.label}
              <span
                role="button"
                tabIndex={0}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleOption(opt.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    toggleOption(opt.value);
                  }
                }}
                aria-label={`remove ${opt.label}`}
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#2146f5]/70 transition hover:bg-[#2146f5]/15 hover:text-[#2146f5] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </span>
            </span>
          ))
        ) : (
          <span className="min-w-0 flex-1 truncate text-right text-slate-500">
            {placeholderText}
          </span>
        )}
        <ArrowDown2
          className={`ms-auto h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""
            }`}
        />
      </button>

      {shouldRender && (
        <div
          className={`absolute right-0 z-50 w-full max-h-60 overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible
            ? "translate-y-0 opacity-100"
            : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"
            }`}
          role="listbox"
          aria-multiselectable="true"
        >
          {options.map((option) => {
            const selected = value.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleOption(option.value)}
                className={`flex w-full items-center gap-2 px-3 py-2.5 text-sm transition-colors ${selected
                  ? "bg-[#F4F7FF] text-slate-900 font-medium"
                  : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                role="option"
                aria-selected={selected}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${selected
                    ? "border-[#2146f5] bg-[#2146f5]"
                    : "border-slate-300 bg-white"
                    }`}
                  aria-hidden
                >
                  {selected ? <TickSquare className="h-3 w-3 text-white" strokeWidth={3} /> : null}
                </span>
                <span className="flex-1 text-right">{option.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function buildInitialForm(initialPosting?: EmployerPosting | null): FormState {
  if (!initialPosting) {
    return emptyState;
  }

  return {
    title: initialPosting.title,
    description: initialPosting.description ?? "",
    requiredExperience: initialPosting.requiredExperience ?? "",
    adVisibility: initialPosting.adVisibility ?? (initialPosting.anonymous ? "Anonymous" : "Public"),
    adDuration: initialPosting.adDuration != null ? String(initialPosting.adDuration) : "",
    minimumRequirements: initialPosting.minimumRequirements ?? "",
    jobRegion: (() => {
      const raw = initialPosting.jobRegion && initialPosting.jobRegion !== "-" ? initialPosting.jobRegion : (initialPosting.region && initialPosting.region !== "-" ? initialPosting.region : "");
      const legacyMap: Record<string, string> = { central_israel: "center", northern_israel: "north", southern_israel: "south", jerusalem_area: "jerusalem", work_from_home: "remote" };
      return raw ? (legacyMap[raw] ?? raw) : "";
    })(),
    salesInteractionFormat: initialPosting.salesInteractionFormat ?? "",
    employmentScope: initialPosting.employmentScope ?? initialPosting.employmentExtent ?? "",
    languagesRequired: parseMultiSelect(initialPosting.languagesRequired ?? initialPosting.languages),
    employmentType: initialPosting.employmentType ?? "",
    customerTypes: parseMultiSelect(initialPosting.customerTypes),
    leadOrigin: parseMultiSelect(initialPosting.leadOrigin ?? initialPosting.leadTypes),
    baseSalary: initialPosting.baseSalary != null ? String(initialPosting.baseSalary) : "",
    averageTotalCompensation: initialPosting.averageTotalCompensation != null ? String(initialPosting.averageTotalCompensation) : (initialPosting.totalSalary != null ? String(initialPosting.totalSalary) : ""),
    hideBaseSalary: Boolean(initialPosting.hideBaseSalary),
    hideAverageTotalCompensation: Boolean(initialPosting.hideAverageTotalCompensation),
    keyResponsibilities: initialPosting.keyResponsibilities ?? "",
    workLocation: initialPosting.workLocation ?? initialPosting.city ?? "",
    daysWorkingHoursRange: parseMultiSelect(initialPosting.daysWorkingHoursRange),
    productsServicesSold: initialPosting.productsServicesSold ?? "",
    averageTenureSalesReps: initialPosting.averageTenureSalesReps ?? "",
    averageDealSize: initialPosting.averageDealSize != null ? String(initialPosting.averageDealSize) : "",
    maximumTotalCompensation: initialPosting.maximumTotalCompensation != null ? String(initialPosting.maximumTotalCompensation) : "",
    trainingProgramAvailable: normalizeTrainingProgramAvailableInput(
      initialPosting.trainingProgramAvailable,
    ),
    trainingProgramDuration: initialPosting.trainingProgramDuration ?? "",
    salesDepartmentTenure: initialPosting.salesDepartmentTenure ?? "",
    salesDepartmentSize: initialPosting.salesDepartmentSize ?? "",
    salesManagerTenure: initialPosting.salesManagerTenure ?? "",
    companyTenure: initialPosting.companyTenure ?? "",
    salesMethodology: initialPosting.salesMethodology ?? "",
    salesRepBenefitsPerks: initialPosting.salesRepBenefitsPerks ?? "",
    kpisMeasurements: parseMultiSelect(initialPosting.kpisMeasurements),
    coachingRoutineCoachType: initialPosting.coachingRoutineCoachType ?? "",
  };
}

export default function EmployerJobPostingEditor({
  open,
  mode,
  initialPosting,
  submitting,
  error,
  onClose,
  onSubmit,
  onPublish,
}: EmployerJobPostingEditorProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(1);
  // Step of the 2-step regular editor (the extended one uses `currentStep`).
  const [regularStep, setRegularStep] = useState<1 | 2>(1);
  // New jobs open in the Regular editor (shorter, 2 steps); employers can
  // switch to Extended from the header toggle. Editing an existing
  // posting respects the mode it was created in (legacy rows without a
  // mode keep opening in Extended, as before).
  const [editorView, setEditorView] = useState<"regular" | "advanced">(
    initialPosting ? (initialPosting.editorMode === "regular" ? "regular" : "advanced") : "regular",
  );
  const [aiFillModalOpen, setAiFillModalOpen] = useState(false);
  const [aiFillDescription, setAiFillDescription] = useState("");
  const [aiFillLoading, setAiFillLoading] = useState(false);
  // Quick-buy purchase modal opened from the price button next to Publish.
  const [buyDialogOpen, setBuyDialogOpen] = useState(false);
  // Scrolls the form body back to the top whenever either wizard changes
  // step. Without this, the previous step's scroll position carries over
  // and the user lands mid-page on the new step.
  const formScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    formScrollRef.current?.scrollTo({ top: 0 });
  }, [currentStep, regularStep, editorView]);

  const t = useTranslations("jobPostingEditor");
  const tm = useTranslations("matchingCriteria");
  const tvEmployer = useTranslations("employerJobView");
  const tTip = useTranslations("employerTooltips");
  const locale = useLocale();

  const phHere = t("placeholderTypeHere");

  // Israeli-city options for the work-location field — same source the
  // candidate profile uses, so the employer gets identical autocomplete.
  const cityAutocompleteOptions = useMemo(
    () => getIsraeliCityAutocompleteOptions(locale),
    [locale],
  );

  const requiredExperienceOptions = useMemo(
    () =>
      REQUIRED_EXPERIENCE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`requiredExperience.${o.value}` as never),
      })),
    [tm],
  );

  const adVisibilityOptions = useMemo(
    () => [
      { value: "Public", label: t("adVisibilityPublic") },
      { value: "Anonymous", label: t("adVisibilityAnonymous") },
    ],
    [t],
  );

  const adDurationOptions = useMemo(
    () =>
      (["2", "4"] as const).map((weeks) => ({
        value: weeks,
        label: t("adDurationWeeks", { weeks: Number(weeks) }),
      })),
    [t],
  );

  const salesInteractionFormatOptions = useMemo(
    () =>
      SALES_INTERACTION_FORMAT_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`salesFormat.${o.value}` as never),
      })),
    [tm],
  );

  const employmentScopeOptions = useMemo(
    () =>
      EMPLOYMENT_SCOPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`employmentScope.${o.value}` as never),
      })),
    [tm],
  );

  const employmentTypeOptions = useMemo(
    () =>
      EMPLOYMENT_TYPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`employmentType.${o.value}` as never),
      })),
    [tm],
  );

  const jobRegionOptions = useMemo(
    () =>
      JOB_REGION_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`jobRegion.${o.value}` as never),
      })),
    [tm],
  );

  const languageOptions = useMemo(
    () =>
      LANGUAGE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`language.${o.value}` as never),
      })),
    [tm],
  );

  const customerTypeOptions = useMemo(
    () =>
      CUSTOMER_TYPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`customerType.${o.value}` as never),
      })),
    [tm],
  );

  const leadOriginOptions = useMemo(
    () =>
      LEAD_ORIGIN_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`leadOrigin.${o.value}` as never),
      })),
    [tm],
  );

  const daysWorkingHoursRangeOptions = useMemo(
    () =>
      DAYS_WORKING_HOURS_VALUES.map((v) => ({
        value: v,
        label: tvEmployer(`daysWorkingHours.${dayHoursTranslationKey(v)}` as never),
      })),
    [tvEmployer],
  );

  const salesMethodologyOptions = useMemo(
    () =>
      SALES_METHODOLOGY_VALUES.map((v) => ({
        value: v,
        label: tvEmployer(`salesMethodology.${v}` as never),
      })),
    [tvEmployer],
  );

  const kpisMeasurementsOptions = useMemo(
    () =>
      KPI_MEASUREMENT_VALUES.map((v) => ({
        value: v,
        label: tvEmployer(`kpis.${v}` as never),
      })),
    [tvEmployer],
  );

  const coachingRoutineCoachTypeOptions = useMemo(
    () => [
      { value: "yes", label: tvEmployer("coaching.yes") },
      { value: "no", label: tvEmployer("coaching.no") },
    ],
    [tvEmployer],
  );

  const validationSchema = useMemo(
    () => createJobPostingValidationSchema((key) => t(key as never)),
    [t],
  );

  const formik = useFormik<FormState>({
    initialValues: buildInitialForm(initialPosting),
    validationSchema,
    enableReinitialize: true,
    validateOnChange: false,
    validateOnBlur: false,
    onSubmit: (values, { setSubmitting }) => {
      const baseSalary = parseSalaryToInt(values.baseSalary);
      const averageTotalCompensation = parseSalaryToInt(values.averageTotalCompensation);

      const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
        ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
        : null;
      const averageDealSize = hasText(values.averageDealSize)
        ? Number(values.averageDealSize.replace(/,/g, "").trim())
        : null;

      onSubmit({
        title: values.title.trim(),
        description: hasText(values.description) ? values.description.trim() : null,
        requiredExperience: hasText(values.requiredExperience) ? values.requiredExperience : null,
        adVisibility: hasText(values.adVisibility) ? values.adVisibility : null,
        adDuration: hasText(values.adDuration) ? Number(values.adDuration) : null,
        minimumRequirements: hasText(values.minimumRequirements)
          ? values.minimumRequirements.trim()
          : null,
        jobRegion: hasText(values.jobRegion) ? values.jobRegion : null,
        salesInteractionFormat: hasText(values.salesInteractionFormat)
          ? values.salesInteractionFormat
          : null,
        employmentScope: hasText(values.employmentScope) ? values.employmentScope : null,
        languagesRequired: serializeMultiSelect(values.languagesRequired),
        employmentType: hasText(values.employmentType) ? values.employmentType : null,
        customerTypes: serializeMultiSelect(values.customerTypes),
        leadOrigin: serializeMultiSelect(values.leadOrigin),
        baseSalary,
        averageTotalCompensation,
        hideBaseSalary: values.hideBaseSalary,
        hideAverageTotalCompensation: values.hideAverageTotalCompensation,
        keyResponsibilities: hasText(values.keyResponsibilities)
          ? values.keyResponsibilities.trim()
          : null,
        workLocation: hasText(values.workLocation) ? values.workLocation.trim() : null,
        daysWorkingHoursRange: serializeMultiSelect(values.daysWorkingHoursRange),
        productsServicesSold: hasText(values.productsServicesSold)
          ? values.productsServicesSold.trim()
          : null,
        averageTenureSalesReps: hasText(values.averageTenureSalesReps)
          ? values.averageTenureSalesReps.trim()
          : null,
        averageDealSize: averageDealSize != null ? Math.round(averageDealSize) : null,
        maximumTotalCompensation:
          maximumTotalCompensation != null ? Math.round(maximumTotalCompensation) : null,
        trainingProgramAvailable: hasText(values.trainingProgramAvailable)
          ? values.trainingProgramAvailable.trim()
          : null,
        trainingProgramDuration: hasText(values.trainingProgramDuration)
          ? values.trainingProgramDuration.trim()
          : null,
        salesDepartmentTenure: hasText(values.salesDepartmentTenure)
          ? values.salesDepartmentTenure.trim()
          : null,
        salesDepartmentSize: hasText(values.salesDepartmentSize)
          ? values.salesDepartmentSize.trim()
          : null,
        salesManagerTenure: hasText(values.salesManagerTenure) ? values.salesManagerTenure.trim() : null,
        companyTenure: hasText(values.companyTenure) ? values.companyTenure.trim() : null,
        salesMethodology: hasText(values.salesMethodology) ? values.salesMethodology : null,
        salesRepBenefitsPerks: hasText(values.salesRepBenefitsPerks)
          ? values.salesRepBenefitsPerks.trim()
          : null,
        kpisMeasurements: serializeMultiSelect(values.kpisMeasurements),
        coachingRoutineCoachType: hasText(values.coachingRoutineCoachType)
          ? values.coachingRoutineCoachType
          : null,
        editorMode: editorView === "regular" ? "REGULAR" : "ADVANCED",
        status: "DRAFT",
      });
    },
  });

  const trainingProgramDropdownOptions = useMemo(() => {
    const raw = formik.values.trainingProgramAvailable;
    const extra =
      !TRAINING_PROGRAM_AVAILABLE_STANDARD.has(raw) && hasText(raw)
        ? [{ value: raw, label: t("previouslySaved", { value: raw }) }]
        : [];
    return [
      ...extra,
      { value: "Yes", label: tvEmployer("trainingProgram.yes") },
      { value: "No", label: tvEmployer("trainingProgram.no") },
    ];
  }, [formik.values.trainingProgramAvailable, t, tvEmployer]);

  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  useEffect(() => {
    if (open) {
      const initialValues = buildInitialForm(initialPosting);
      formik.resetForm({ values: initialValues });
      setShouldRender(true);
      setIsVisible(false);
      const timer = setTimeout(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setIsVisible(true);
          });
        });
      }, 10);
      document.body.style.overflow = "hidden";
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
        document.body.style.overflow = "";
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [open]);

  // Keyed on the posting id (not the object): the dashboard refetches its
  // postings on `clever-billing-updated` (e.g. after a purchase made from
  // this editor), which hands us a fresh object for the same posting —
  // re-running this then would wipe the employer's unsaved edits.
  const initialPostingId = initialPosting?.id ?? null;
  useEffect(() => {
    if (open) {
      setCurrentStep(1);
      setRegularStep(1);
      // New job → Regular by default; editing → the posting's own mode.
      setEditorView(
        initialPosting ? (initialPosting.editorMode === "regular" ? "regular" : "advanced") : "regular",
      );
      if (initialPosting) {
        const initialValues = buildInitialForm(initialPosting);
        formik.setValues(initialValues);
        formik.setTouched({});
        formik.setErrors({});
      }
    }
  }, [initialPostingId, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      // Escape inside the purchase modal belongs to it, not to the editor
      // (closing the editor would throw away the draft).
      if (event.key === "Escape" && !buyDialogOpen) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose, buyDialogOpen]);

  // Publishing consumes a post credit unless the job is already live /
  // closed / expired (then Publish just saves an update).
  const isAlreadyPublished = Boolean(
    initialPosting &&
      (initialPosting.status === "live" ||
        initialPosting.status === "closed" ||
        initialPosting.status === "expired"),
  );
  const creditStatus = usePublishCreditStatus(open && !isAlreadyPublished);
  const selectedDurationWeeks: 2 | 4 | null =
    formik.values.adDuration === "4" ? 4 : formik.values.adDuration === "2" ? 2 : null;

  // Price / "free" / "from your package" element on the Publish row. The
  // footer actions sit on the LEFT (popup rule); this renders after the
  // Publish button, i.e. as the leftmost item with Publish right next to
  // it. Shown once a duration is picked, and only when publishing will
  // consume a credit.
  const renderPriceButton = () => {
    if (isAlreadyPublished || !selectedDurationWeeks) return null;
    return (
      <div className="shrink-0">
        <PublishPriceButton
          durationWeeks={selectedDurationWeeks}
          status={creditStatus.sourceFor(selectedDurationWeeks)}
          onBuy={() => setBuyDialogOpen(true)}
        />
      </div>
    );
  };

  const completedMandatoryCount = useMemo(() => {
    const checks = [
      hasText(formik.values.requiredExperience),
      hasText(formik.values.jobRegion),
      hasText(formik.values.salesInteractionFormat),
      hasText(formik.values.employmentScope),
      formik.values.languagesRequired.length > 0,
      hasText(formik.values.employmentType),
      formik.values.customerTypes.length > 0,
      formik.values.leadOrigin.length > 0,
      hasText(formik.values.baseSalary),
      hasText(formik.values.averageTotalCompensation),
    ];
    return checks.filter(Boolean).length;
  }, [formik.values]);

  const allMandatoryReady = completedMandatoryCount === 10;

  const toggleValue = (values: string[], value: string) =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

  const advancedStepHint = useMemo(() => {
    if (currentStep === 1) return t("advancedStep1");
    if (currentStep === 2) return t("advancedStep2");
    if (currentStep === 3) return t("advancedStep3");
    return t("advancedStep4");
  }, [currentStep, t]);

  if (!shouldRender) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-4">
      <button
        className={`absolute inset-0 cursor-default bg-[#0b102c]/55 transition-opacity duration-300 ${isVisible ? "opacity-100" : "opacity-0"
          }`}
        type="button"
        onClick={onClose}
        aria-label={t("closeDialog")}
      />
      <div
        className={`relative z-10 flex h-full w-full flex-col bg-white text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] transition-all duration-300 sm:h-auto sm:max-h-[90vh] sm:max-w-4xl sm:rounded-[32px] ${isVisible
          ? "translate-y-0 sm:scale-100 opacity-100"
          : "translate-y-4 sm:scale-95 opacity-0"
          }`}
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col items-start gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-6" dir="rtl">
          <div className="min-w-0 flex-1 text-right">
            <h2 className="text-lg font-semibold sm:text-xl">
              {mode === "create" ? t("titleCreate") : t("titleEdit")}
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              {editorView === "regular"
                ? t("subtitleAdvanced", {
                  current: regularStep,
                  total: 2,
                  stepHint: regularStep === 1 ? t("regularStep1") : t("regularStep2"),
                })
                : t("subtitleAdvanced", {
                  current: currentStep,
                  total: 4,
                  stepHint: advancedStepHint,
                })}
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
            <button
              type="button"
              onClick={() => setAiFillModalOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100/80 px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/80 hover:border-slate-300 cursor-pointer"
              dir="rtl"
            >
              <MagicStar className="h-4 w-4" />
              <span className="hidden sm:inline">{t("fillWithAi")}</span>
            </button>
            {/*
              Toggle is wrapped with a brand-accent ring + tooltip so employers
              actually notice the advanced editor exists. Testers in the soft
              launch didn't realise it was clickable.
            */}
            <div className="flex items-center gap-1.5">
              <div
                className="flex rounded-lg border-2 border-[#2146f5] bg-[#EEF2FF] p-0.5 shadow-[0_0_0_4px_rgba(33,70,245,0.12)]"
                role="group"
                aria-label={t("editorViewAria")}
              >
                <button
                  type="button"
                  onClick={() => setEditorView("regular")}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${editorView === "regular" ? "bg-white text-[#2146f5] shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  {t("regular")}
                </button>
                <button
                  type="button"
                  onClick={() => setEditorView("advanced")}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${editorView === "advanced" ? "bg-white text-[#2146f5] shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  {t("advanced")}
                </button>
              </div>
              <HelpHint hint={t("editorViewTooltip")} />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ms-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer sm:ms-0 sm:h-8 sm:w-8"
              aria-label={t("closeDialog")}
            >
              <X className="h-5 w-5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>

        <div ref={formScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6">
          <form id="job-posting-form" className="space-y-5" onSubmit={formik.handleSubmit} dir="rtl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <RequiredFieldsHint />
              {editorView === "regular" ? (
                <ol
                  className="flex items-center gap-2 text-xs font-medium"
                  aria-label={t("stepProgress", { current: regularStep, total: 2 })}
                >
                  {([1, 2] as const).map((step) => {
                    const active = regularStep === step;
                    const done = regularStep > step;
                    return (
                      <li key={step} className="flex items-center gap-2">
                        {step === 2 ? <span className="h-px w-6 bg-slate-300" aria-hidden /> : null}
                        <span
                          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 ${active
                            ? "bg-[#EEF2FF] text-[#2146f5]"
                            : done
                              ? "text-[#12C7B1]"
                              : "text-slate-400"
                            }`}
                          aria-current={active ? "step" : undefined}
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${active
                              ? "bg-[#2146f5] text-white"
                              : done
                                ? "bg-[#12C7B1] text-white"
                                : "bg-slate-200 text-slate-500"
                              }`}
                          >
                            {step}
                          </span>
                          {step === 1 ? t("regularStep1") : t("regularStep2")}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : null}
            </div>
            {editorView === "regular" && regularStep === 1 && (
              <div className="grid gap-4 md:grid-cols-2">
                <label>
                  <RequiredFieldLabel hint={tTip("title")}>{t("labelJobTitle")}</RequiredFieldLabel>
                  <input
                    name="title"
                    value={formik.values.title}
                    onChange={async (e) => {
                      formik.handleChange(e);
                      formik.setFieldTouched("title", true);
                      await formik.validateField("title");
                      if (e.target.value.trim()) formik.setFieldError("title", undefined);
                    }}
                    onBlur={formik.handleBlur}
                    className={`mt-2 h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.title && formik.errors.title ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
                    placeholder={phHere}
                  />
                  {formik.touched.title && formik.errors.title && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.title}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("requiredExperience")}>{t("labelRequiredExperience")}</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.requiredExperience}
                    options={requiredExperienceOptions}
                    error={!!(formik.touched.requiredExperience && formik.errors.requiredExperience)}
                    formField="requiredExperience"
                    onChange={async (value) => {
                      formik.setFieldTouched("requiredExperience", true);
                      await formik.setFieldValue("requiredExperience", value, true);
                      if (value) formik.setFieldError("requiredExperience", undefined);
                    }}
                  />
                  {formik.touched.requiredExperience && formik.errors.requiredExperience && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.requiredExperience}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("salesInteractionFormat")}>{t("labelSalesInteractionFormat")}</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.salesInteractionFormat}
                    options={salesInteractionFormatOptions}
                    error={!!(formik.touched.salesInteractionFormat && formik.errors.salesInteractionFormat)}
                    formField="salesInteractionFormat"
                    onChange={async (value) => {
                      formik.setFieldTouched("salesInteractionFormat", true);
                      await formik.setFieldValue("salesInteractionFormat", value, true);
                      if (value) formik.setFieldError("salesInteractionFormat", undefined);
                    }}
                  />
                  {formik.touched.salesInteractionFormat && formik.errors.salesInteractionFormat && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.salesInteractionFormat}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("employmentType")}>{t("labelEmploymentType")}</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.employmentType}
                    options={employmentTypeOptions}
                    error={!!(formik.touched.employmentType && formik.errors.employmentType)}
                    formField="employmentType"
                    onChange={async (value) => {
                      formik.setFieldTouched("employmentType", true);
                      await formik.setFieldValue("employmentType", value, true);
                      if (value) formik.setFieldError("employmentType", undefined);
                    }}
                  />
                  {formik.touched.employmentType && formik.errors.employmentType && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.employmentType}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("jobRegion")}>{t("labelJobRegion")}</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.jobRegion}
                    options={jobRegionOptions}
                    error={!!(formik.touched.jobRegion && formik.errors.jobRegion)}
                    formField="jobRegion"
                    onChange={async (value) => {
                      formik.setFieldTouched("jobRegion", true);
                      await formik.setFieldValue("jobRegion", value, true);
                      if (value) formik.setFieldError("jobRegion", undefined);
                    }}
                  />
                  {formik.touched.jobRegion && formik.errors.jobRegion && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.jobRegion}</p>
                  )}
                </label>
                <label>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    {t("labelWorkLocationOffice")}
                    <HelpHint hint={tTip("workLocation")} />
                  </span>
                  <Autocomplete
                    value={formik.values.workLocation}
                    options={cityAutocompleteOptions}
                    onChange={(value) => {
                      void formik.setFieldValue("workLocation", value, true);
                    }}
                    placeholder={phHere}
                    aria-label={t("labelWorkLocationOffice")}
                    dir={locale === "he" ? "rtl" : "ltr"}
                    className="mt-2"
                  />
                </label>
                <label>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">
                    {t("labelBaseSalary")}
                    <HelpHint hint={tTip("baseSalary")} />
                  </span>
                  <div
                    className={`mt-2 flex h-11 items-stretch overflow-hidden rounded-xl border focus-within:ring-2 focus-within:ring-[#2146f5]/20 ${formik.touched.baseSalary && formik.errors.baseSalary ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
                  >
                    <input
                      value={formik.values.baseSalary}
                      onChange={async (e) => {
                        formik.handleChange(e);
                        formik.setFieldTouched("baseSalary", true);
                        await formik.validateField("baseSalary");
                        if (e.target.value.trim()) formik.setFieldError("baseSalary", undefined);
                      }}
                      onBlur={formik.handleBlur}
                      name="baseSalary"
                      className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm focus:outline-none"
                      inputMode="numeric"
                      placeholder={phHere}
                    />
                    <span
                      className="flex shrink-0 items-center border-s border-slate-200 px-3 text-sm font-semibold text-slate-500"
                      aria-hidden
                    >
                      ₪
                    </span>
                  </div>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={formik.values.hideBaseSalary}
                      onChange={(event) => {
                        void formik.setFieldValue("hideBaseSalary", event.target.checked);
                      }}
                      className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                    />
                    {t("labelHideBaseSalary")}
                    <HelpHint hint={tTip("hideBaseSalary")} />
                  </label>
                  {formik.touched.baseSalary && formik.errors.baseSalary && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.baseSalary}</p>
                  )}
                </label>
                <label>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">
                    {t("labelAverageTotalCompensation")}
                    <HelpHint hint={tTip("averageTotalCompensation")} />
                  </span>
                  <div
                    className={`mt-2 flex h-11 items-stretch overflow-hidden rounded-xl border focus-within:ring-2 focus-within:ring-[#2146f5]/20 ${formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
                  >
                    <input
                      value={formik.values.averageTotalCompensation}
                      onChange={async (e) => {
                        formik.handleChange(e);
                        formik.setFieldTouched("averageTotalCompensation", true);
                        await formik.validateField("averageTotalCompensation");
                        if (e.target.value.trim()) formik.setFieldError("averageTotalCompensation", undefined);
                      }}
                      onBlur={formik.handleBlur}
                      name="averageTotalCompensation"
                      className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm focus:outline-none"
                      inputMode="numeric"
                      placeholder={phHere}
                    />
                    <span
                      className="flex shrink-0 items-center border-s border-slate-200 px-3 text-sm font-semibold text-slate-500"
                      aria-hidden
                    >
                      ₪
                    </span>
                  </div>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={formik.values.hideAverageTotalCompensation}
                      onChange={(event) => {
                        void formik.setFieldValue("hideAverageTotalCompensation", event.target.checked);
                      }}
                      className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                    />
                    {t("labelHideAverageTotalCompensation")}
                    <HelpHint hint={tTip("hideAverageTotalCompensation")} />
                  </label>
                  {formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.averageTotalCompensation}</p>
                  )}
                </label>
              </div>
            )}

            {editorView === "regular" && regularStep === 2 && (
              <div className="grid gap-4 md:grid-cols-2">
                <label className="md:col-span-2">
                  <RequiredFieldLabel hint={tTip("descriptionRegular")}>{t("labelJobDescription")}</RequiredFieldLabel>
                  <textarea
                    name="description"
                    rows={3}
                    value={formik.values.description}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    placeholder={phHere}
                  />
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("employmentScope")}>{t("labelEmploymentScope")}</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.employmentScope}
                    options={employmentScopeOptions}
                    error={!!(formik.touched.employmentScope && formik.errors.employmentScope)}
                    formField="employmentScope"
                    onChange={async (value) => {
                      formik.setFieldTouched("employmentScope", true);
                      await formik.setFieldValue("employmentScope", value, true);
                      if (value) formik.setFieldError("employmentScope", undefined);
                    }}
                  />
                  {formik.touched.employmentScope && formik.errors.employmentScope && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.employmentScope}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("languagesRequired")}>{t("labelLanguagesRequired")}</RequiredFieldLabel>
                  <AnimatedMultiSelect
                    value={formik.values.languagesRequired}
                    options={languageOptions}
                    error={!!(formik.touched.languagesRequired && formik.errors.languagesRequired)}
                    formField="languagesRequired"
                    onChange={async (values) => {
                      formik.setFieldTouched("languagesRequired", true);
                      await formik.setFieldValue("languagesRequired", values, true);
                      if (values && values.length > 0) formik.setFieldError("languagesRequired", undefined);
                    }}
                  />
                  {formik.touched.languagesRequired && formik.errors.languagesRequired && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.languagesRequired}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("customerTypes")}>{t("labelCustomerTypes")}</RequiredFieldLabel>
                  <AnimatedMultiSelect
                    value={formik.values.customerTypes}
                    options={customerTypeOptions}
                    error={!!(formik.touched.customerTypes && formik.errors.customerTypes)}
                    formField="customerTypes"
                    onChange={async (values) => {
                      formik.setFieldTouched("customerTypes", true);
                      await formik.setFieldValue("customerTypes", values, true);
                      if (values && values.length > 0) formik.setFieldError("customerTypes", undefined);
                    }}
                  />
                  {formik.touched.customerTypes && formik.errors.customerTypes && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.customerTypes}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("leadOrigin")}>{t("labelLeadOrigin")}</RequiredFieldLabel>
                  <AnimatedMultiSelect
                    value={formik.values.leadOrigin}
                    options={leadOriginOptions}
                    error={!!(formik.touched.leadOrigin && formik.errors.leadOrigin)}
                    formField="leadOrigin"
                    onChange={async (values) => {
                      formik.setFieldTouched("leadOrigin", true);
                      await formik.setFieldValue("leadOrigin", values, true);
                      if (values && values.length > 0) formik.setFieldError("leadOrigin", undefined);
                    }}
                  />
                  {formik.touched.leadOrigin && formik.errors.leadOrigin && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.leadOrigin}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel hint={tTip("adVisibility")}>{t("labelAdVisibility")}</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.adVisibility}
                    options={adVisibilityOptions}
                    error={!!(formik.touched.adVisibility && formik.errors.adVisibility)}
                    formField="adVisibility"
                    onChange={async (value) => {
                      formik.setFieldTouched("adVisibility", true);
                      await formik.setFieldValue("adVisibility", value, true);
                      if (value) formik.setFieldError("adVisibility", undefined);
                    }}
                  />
                  {formik.touched.adVisibility && formik.errors.adVisibility && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.adVisibility}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel>{t("labelAdDuration")}</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.adDuration}
                    options={adDurationOptions}
                    error={!!(formik.touched.adDuration && formik.errors.adDuration)}
                    formField="adDuration"
                    onChange={async (value) => {
                      formik.setFieldTouched("adDuration", true);
                      await formik.setFieldValue("adDuration", value, true);
                      if (value) formik.setFieldError("adDuration", undefined);
                    }}
                  />
                  {formik.touched.adDuration && formik.errors.adDuration && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.adDuration}</p>
                  )}
                </label>
              </div>
            )}

            {editorView === "advanced" && currentStep === 1 && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <RequiredFieldLabel hint={tTip("titleAdvanced")}>{t("labelJobTitle")}</RequiredFieldLabel>
                    <input
                      name="title"
                      value={formik.values.title}
                      onChange={async (e) => {
                        formik.handleChange(e);
                        formik.setFieldTouched("title", true);
                        await formik.validateField("title");
                        if (e.target.value.trim()) {
                          formik.setFieldError("title", undefined);
                        }
                      }}
                      onBlur={formik.handleBlur}
                      className={`mt-2 h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.title && formik.errors.title
                        ? "border-red-300 bg-red-50"
                        : "border-slate-200 bg-[#F6F8FC]"
                        }`}
                      placeholder={phHere}
                    />
                    {formik.touched.title && formik.errors.title && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.title}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("requiredExperienceAdvanced")}>{t("labelRequiredExperience")}</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.requiredExperience}
                      options={requiredExperienceOptions}
                      error={!!(formik.touched.requiredExperience && formik.errors.requiredExperience)}
                      formField="requiredExperience"
                      onChange={async (value) => {
                        formik.setFieldTouched("requiredExperience", true);
                        await formik.setFieldValue("requiredExperience", value, true);
                        if (value) {
                          formik.setFieldError("requiredExperience", undefined);
                        }
                      }}
                    />
                    {formik.touched.requiredExperience && formik.errors.requiredExperience && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.requiredExperience}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("adVisibility")}>{t("labelAdVisibility")}</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.adVisibility}
                      options={adVisibilityOptions}
                      error={!!(formik.touched.adVisibility && formik.errors.adVisibility)}
                      formField="adVisibility"
                      onChange={async (value) => {
                        formik.setFieldTouched("adVisibility", true);
                        await formik.setFieldValue("adVisibility", value, true);
                        if (value) {
                          formik.setFieldError("adVisibility", undefined);
                        }
                      }}
                    />
                    {formik.touched.adVisibility && formik.errors.adVisibility && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.adVisibility}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel>{t("labelAdDuration")}</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.adDuration}
                      options={adDurationOptions}
                      error={!!(formik.touched.adDuration && formik.errors.adDuration)}
                      formField="adDuration"
                      onChange={async (value) => {
                        formik.setFieldTouched("adDuration", true);
                        await formik.setFieldValue("adDuration", value, true);
                        if (value) {
                          formik.setFieldError("adDuration", undefined);
                        }
                      }}
                    />
                    {formik.touched.adDuration && formik.errors.adDuration && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.adDuration}</p>
                    )}
                  </label>

                  <label className="md:col-span-2">
                    <RequiredFieldLabel hint={tTip("descriptionAdvanced")}>{t("labelJobDescription")}</RequiredFieldLabel>
                    <textarea
                      name="description"
                      rows={3}
                      value={formik.values.description}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>

                  <label className="md:col-span-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelKeyResponsibilities")}
                      <HelpHint hint={tTip("keyResponsibilities")} />
                    </span>
                    <textarea
                      name="keyResponsibilities"
                      rows={3}
                      value={formik.values.keyResponsibilities}
                      onChange={async (e) => {
                        formik.handleChange(e);
                        formik.setFieldTouched("keyResponsibilities", true);
                        await formik.validateField("keyResponsibilities");
                        if (e.target.value.trim()) {
                          formik.setFieldError("keyResponsibilities", undefined);
                        }
                      }}
                      onBlur={formik.handleBlur}
                      className={`mt-2 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.keyResponsibilities && formik.errors.keyResponsibilities
                        ? "border-red-300 bg-red-50"
                        : "border-slate-200 bg-[#F6F8FC]"
                        }`}
                      placeholder={phHere}
                    />
                    {formik.touched.keyResponsibilities && formik.errors.keyResponsibilities && (
                      <p className="mt-1 text-xs text-red-600">
                        {String(formik.errors.keyResponsibilities)}
                      </p>
                    )}
                  </label>

                  <label className="md:col-span-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelMinimumRequirements")}
                      <HelpHint hint={tTip("minimumRequirements")} />
                    </span>
                    <textarea
                      name="minimumRequirements"
                      rows={3}
                      value={formik.values.minimumRequirements}
                      onChange={async (e) => {
                        formik.handleChange(e);
                        formik.setFieldTouched("minimumRequirements", true);
                        await formik.validateField("minimumRequirements");
                        if (e.target.value.trim()) {
                          formik.setFieldError("minimumRequirements", undefined);
                        }
                      }}
                      onBlur={formik.handleBlur}
                      className={`mt-2 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.minimumRequirements && formik.errors.minimumRequirements
                        ? "border-red-300 bg-red-50"
                        : "border-slate-200 bg-[#F6F8FC]"
                        }`}
                      placeholder={phHere}
                    />
                    {formik.touched.minimumRequirements && formik.errors.minimumRequirements && (
                      <p className="mt-1 text-xs text-red-600">
                        {String(formik.errors.minimumRequirements)}
                      </p>
                    )}
                  </label>
                </div>
              </>
            )}

            {editorView === "advanced" && currentStep === 2 && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <RequiredFieldLabel hint={tTip("jobRegion")}>{t("labelJobRegion")}</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.jobRegion}
                      options={jobRegionOptions}
                      error={!!(formik.touched.jobRegion && formik.errors.jobRegion)}
                      formField="jobRegion"
                      onChange={async (value) => {
                        formik.setFieldTouched("jobRegion", true);
                        await formik.setFieldValue("jobRegion", value, true);
                        if (value) {
                          formik.setFieldError("jobRegion", undefined);
                        }
                      }}
                    />
                    {formik.touched.jobRegion && formik.errors.jobRegion && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.jobRegion}</p>
                    )}
                  </label>

                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelDaysWorkingHoursRange")}
                      <HelpHint hint={tTip("daysWorkingHoursRange")} />
                    </span>
                    <AnimatedMultiSelect
                      value={formik.values.daysWorkingHoursRange}
                      options={daysWorkingHoursRangeOptions}
                      onChange={(values) => {
                        formik.setFieldValue("daysWorkingHoursRange", values, true);
                        formik.setFieldTouched("daysWorkingHoursRange", true);
                      }}
                    />
                  </label>

                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelWorkLocationOffice")}
                      <HelpHint hint={tTip("workLocation")} />
                    </span>
                    <Autocomplete
                      value={formik.values.workLocation}
                      options={cityAutocompleteOptions}
                      onChange={(value) => {
                        void formik.setFieldValue("workLocation", value, true);
                      }}
                      placeholder={phHere}
                      aria-label={t("labelWorkLocationOffice")}
                      dir={locale === "he" ? "rtl" : "ltr"}
                      className="mt-2"
                    />
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("salesInteractionFormat")}>{t("labelSalesInteractionFormat")}</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.salesInteractionFormat}
                      options={salesInteractionFormatOptions}
                      error={!!(formik.touched.salesInteractionFormat && formik.errors.salesInteractionFormat)}
                      formField="salesInteractionFormat"
                      onChange={async (value) => {
                        formik.setFieldTouched("salesInteractionFormat", true);
                        await formik.setFieldValue("salesInteractionFormat", value, true);
                        if (value) {
                          formik.setFieldError("salesInteractionFormat", undefined);
                        }
                      }}
                    />
                    {formik.touched.salesInteractionFormat && formik.errors.salesInteractionFormat && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.salesInteractionFormat}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("employmentScope")}>{t("labelEmploymentScope")}</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.employmentScope}
                      options={employmentScopeOptions}
                      error={!!(formik.touched.employmentScope && formik.errors.employmentScope)}
                      formField="employmentScope"
                      onChange={async (value) => {
                        formik.setFieldTouched("employmentScope", true);
                        await formik.setFieldValue("employmentScope", value, true);
                        if (value) {
                          formik.setFieldError("employmentScope", undefined);
                        }
                      }}
                    />
                    {formik.touched.employmentScope && formik.errors.employmentScope && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.employmentScope}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("employmentType")}>{t("labelEmploymentType")}</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.employmentType}
                      options={employmentTypeOptions}
                      error={!!(formik.touched.employmentType && formik.errors.employmentType)}
                      formField="employmentType"
                      onChange={async (value) => {
                        formik.setFieldTouched("employmentType", true);
                        await formik.setFieldValue("employmentType", value, true);
                        if (value) {
                          formik.setFieldError("employmentType", undefined);
                        }
                      }}
                    />
                    {formik.touched.employmentType && formik.errors.employmentType && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.employmentType}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("languagesRequired")}>{t("labelLanguagesRequired")}</RequiredFieldLabel>
                    <AnimatedMultiSelect
                      value={formik.values.languagesRequired}
                      options={languageOptions}
                      error={!!(formik.touched.languagesRequired && formik.errors.languagesRequired)}
                      formField="languagesRequired"
                      onChange={async (values) => {
                        formik.setFieldTouched("languagesRequired", true);
                        await formik.setFieldValue("languagesRequired", values, true);
                        if (values && values.length > 0) {
                          formik.setFieldError("languagesRequired", undefined);
                        }
                      }}
                    />
                    {formik.touched.languagesRequired && formik.errors.languagesRequired && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.languagesRequired}</p>
                    )}
                  </label>
                </div>
              </>
            )}

            {editorView === "advanced" && currentStep === 3 && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelProductsServicesSold")}
                      <HelpHint hint={tTip("productsServicesSold")} />
                    </span>
                    <input
                      name="productsServicesSold"
                      value={formik.values.productsServicesSold}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("customerTypes")}>{t("labelCustomerTypes")}</RequiredFieldLabel>
                    <AnimatedMultiSelect
                      value={formik.values.customerTypes}
                      options={customerTypeOptions}
                      error={!!(formik.touched.customerTypes && formik.errors.customerTypes)}
                      formField="customerTypes"
                      onChange={async (values) => {
                        formik.setFieldTouched("customerTypes", true);
                        await formik.setFieldValue("customerTypes", values, true);
                        if (values && values.length > 0) {
                          formik.setFieldError("customerTypes", undefined);
                        }
                      }}
                    />
                    {formik.touched.customerTypes && formik.errors.customerTypes && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.customerTypes}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel hint={tTip("leadOrigin")}>{t("labelLeadOrigin")}</RequiredFieldLabel>
                    <AnimatedMultiSelect
                      value={formik.values.leadOrigin}
                      options={leadOriginOptions}
                      error={!!(formik.touched.leadOrigin && formik.errors.leadOrigin)}
                      formField="leadOrigin"
                      onChange={async (values) => {
                        formik.setFieldTouched("leadOrigin", true);
                        await formik.setFieldValue("leadOrigin", values, true);
                        if (values && values.length > 0) {
                          formik.setFieldError("leadOrigin", undefined);
                        }
                      }}
                    />
                    {formik.touched.leadOrigin && formik.errors.leadOrigin && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.leadOrigin}</p>
                    )}
                  </label>

                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelAverageTenureSalesReps")}
                      <HelpHint hint={tTip("averageTenureSalesReps")} />
                    </span>
                    <input
                      value={formik.values.averageTenureSalesReps}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="averageTenureSalesReps"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelAverageDealSize")}
                      <HelpHint hint={tTip("averageDealSize")} />
                    </span>
                    <input
                      value={formik.values.averageDealSize}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="averageDealSize"
                      className={`mt-2 h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.averageDealSize && formik.errors.averageDealSize
                        ? "border-red-300 bg-red-50"
                        : "border-slate-200 bg-[#F6F8FC]"
                      }`}
                      inputMode="numeric"
                      placeholder={phHere}
                    />
                    {formik.touched.averageDealSize && formik.errors.averageDealSize ? (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.averageDealSize}</p>
                    ) : null}
                  </label>

                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelBaseSalary")}
                      <HelpHint hint={tTip("baseSalary")} />
                    </span>
                    <div
                      className={`mt-2 flex h-11 items-stretch overflow-hidden rounded-xl border focus-within:ring-2 focus-within:ring-[#2146f5]/20 ${formik.touched.baseSalary && formik.errors.baseSalary ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
                    >
                      <input
                        value={formik.values.baseSalary}
                        onChange={async (e) => {
                          formik.handleChange(e);
                          formik.setFieldTouched("baseSalary", true);
                          await formik.validateField("baseSalary");
                          if (e.target.value.trim()) {
                            formik.setFieldError("baseSalary", undefined);
                          }
                        }}
                        onBlur={formik.handleBlur}
                        name="baseSalary"
                        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm focus:outline-none"
                        inputMode="numeric"
                        placeholder={phHere}
                      />
                      <span
                        className="flex shrink-0 items-center border-s border-slate-200 px-3 text-sm font-semibold text-slate-500"
                        aria-hidden
                      >
                        ₪
                      </span>
                    </div>
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={formik.values.hideBaseSalary}
                        onChange={(event) => {
                          void formik.setFieldValue("hideBaseSalary", event.target.checked);
                        }}
                        className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                      />
                      {t("labelHideBaseSalary")}
                      <HelpHint hint={tTip("hideBaseSalary")} />
                    </label>
                    {formik.touched.baseSalary && formik.errors.baseSalary && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.baseSalary}</p>
                    )}
                  </label>

                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelAverageTotalCompensation")}
                      <HelpHint hint={tTip("averageTotalCompensation")} />
                    </span>
                    <div
                      className={`mt-2 flex h-11 items-stretch overflow-hidden rounded-xl border focus-within:ring-2 focus-within:ring-[#2146f5]/20 ${formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
                    >
                      <input
                        value={formik.values.averageTotalCompensation}
                        onChange={async (e) => {
                          formik.handleChange(e);
                          formik.setFieldTouched("averageTotalCompensation", true);
                          await formik.validateField("averageTotalCompensation");
                          if (e.target.value.trim()) {
                            formik.setFieldError("averageTotalCompensation", undefined);
                          }
                        }}
                        onBlur={formik.handleBlur}
                        name="averageTotalCompensation"
                        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm focus:outline-none"
                        inputMode="numeric"
                        placeholder={phHere}
                      />
                      <span
                        className="flex shrink-0 items-center border-s border-slate-200 px-3 text-sm font-semibold text-slate-500"
                        aria-hidden
                      >
                        ₪
                      </span>
                    </div>
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={formik.values.hideAverageTotalCompensation}
                        onChange={(event) => {
                          void formik.setFieldValue("hideAverageTotalCompensation", event.target.checked);
                        }}
                        className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                      />
                      {t("labelHideAverageTotalCompensation")}
                      <HelpHint hint={tTip("hideAverageTotalCompensation")} />
                    </label>
                    {formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.averageTotalCompensation}</p>
                    )}
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelMaximumTotalCompensation")}
                      <HelpHint hint={tTip("maximumTotalCompensation")} />
                    </span>
                    <div className="mt-2 flex h-11 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-[#F6F8FC] focus-within:ring-2 focus-within:ring-[#2146f5]/20">
                      <input
                        value={formik.values.maximumTotalCompensation}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        name="maximumTotalCompensation"
                        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm focus:outline-none"
                        inputMode="numeric"
                        placeholder={phHere}
                      />
                      <span
                        className="flex shrink-0 items-center border-s border-slate-200 px-3 text-sm font-semibold text-slate-500"
                        aria-hidden
                      >
                        ₪
                      </span>
                    </div>
                  </label>
                </div>
              </>
            )}

            {editorView === "advanced" && currentStep === 4 && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelTrainingProgramAvailable")}
                      <HelpHint hint={tTip("trainingProgramAvailable")} />
                    </span>
                    <AnimatedSelect
                      value={formik.values.trainingProgramAvailable}
                      options={trainingProgramDropdownOptions}
                      formField="trainingProgramAvailable"
                      onChange={async (value) => {
                        formik.setFieldTouched("trainingProgramAvailable", true);
                        await formik.setFieldValue("trainingProgramAvailable", value, true);
                      }}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelTrainingProgramDuration")}
                      <HelpHint hint={tTip("trainingProgramDuration")} />
                    </span>
                    <input
                      value={formik.values.trainingProgramDuration}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="trainingProgramDuration"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelSalesDepartmentTenure")}
                      <HelpHint hint={tTip("salesDepartmentTenure")} />
                    </span>
                    <input
                      value={formik.values.salesDepartmentTenure}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesDepartmentTenure"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelSalesDepartmentSize")}
                      <HelpHint hint={tTip("salesDepartmentSize")} />
                    </span>
                    <input
                      value={formik.values.salesDepartmentSize}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesDepartmentSize"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelSalesManagerTenure")}
                      <HelpHint hint={tTip("salesManagerTenure")} />
                    </span>
                    <input
                      value={formik.values.salesManagerTenure}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesManagerTenure"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelCompanyTenure")}
                      <HelpHint hint={tTip("companyTenure")} />
                    </span>
                    <input
                      value={formik.values.companyTenure}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="companyTenure"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelSalesMethodology")}
                      <HelpHint hint={tTip("salesMethodology")} />
                    </span>
                    <AnimatedSelect
                      value={formik.values.salesMethodology}
                      options={salesMethodologyOptions}
                      onChange={(value) => {
                        formik.setFieldValue("salesMethodology", value, true);
                        formik.setFieldTouched("salesMethodology", true);
                      }}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelCoachingRoutineCoachType")}
                      <HelpHint hint={tTip("coachingRoutineCoachType")} />
                    </span>
                    <AnimatedSelect
                      value={formik.values.coachingRoutineCoachType}
                      options={coachingRoutineCoachTypeOptions}
                      onChange={(value) => {
                        formik.setFieldValue("coachingRoutineCoachType", value, true);
                        formik.setFieldTouched("coachingRoutineCoachType", true);
                      }}
                    />
                  </label>
                  <label>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelKpisMeasurements")}
                      <HelpHint hint={tTip("kpisMeasurements")} />
                    </span>
                    <AnimatedMultiSelect
                      value={formik.values.kpisMeasurements}
                      options={kpisMeasurementsOptions}
                      onChange={(values) => {
                        formik.setFieldValue("kpisMeasurements", values, true);
                        formik.setFieldTouched("kpisMeasurements", true);
                      }}
                    />
                  </label>
                  <label className="md:col-span-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {t("labelSalesRepBenefitsPerks")}
                      <HelpHint hint={tTip("salesRepBenefitsPerks")} />
                    </span>
                    <textarea
                      rows={3}
                      value={formik.values.salesRepBenefitsPerks}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesRepBenefitsPerks"
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={phHere}
                    />
                  </label>
                </div>
              </>
            )}
            <div className="flex items-center justify-between rounded-xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-sm mb-4">
              <p className="font-semibold text-slate-900">
                {t("mandatoryCriteriaCount", { count: completedMandatoryCount })}
              </p>
              <p className="text-xs text-slate-500">
                {t("mandatoryCriteriaPublishHint")}
              </p>
            </div>
          </form>
        </div>

        <div className="border-t border-slate-200 p-4 sm:p-6">
          <div className="mb-4" dir="rtl">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">
                {editorView === "regular"
                  ? t("stepProgress", { current: regularStep, total: 2 })
                  : t("stepProgress", { current: currentStep, total: 4 })}
              </p>
              <p className="text-sm font-medium text-slate-500">
                {editorView === "regular"
                  ? regularStep === 2
                    ? t("lastStep")
                    : t("stepsRemainingOne")
                  : currentStep === 4
                    ? t("stepsRemainingOne")
                    : t("stepsRemaining", { count: 4 - currentStep })}
              </p>
            </div>
            <div className="mt-2 h-[6px] w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-[6px] rounded-full bg-[#12C7B1] transition-[width] duration-200"
                style={{ width: `${(editorView === "regular" ? regularStep / 2 : currentStep / 4) * 100}%` }}
              />
            </div>
          </div>
          {/* dir=rtl + justify-end = actions grouped on the LEFT; the
              primary action (Next / Publish) is the leftmost button. */}
          <div className="flex flex-wrap items-center justify-end gap-3" dir="rtl">
            {editorView === "regular" ? (
              <>
                <button
                  type="button"
                  onClick={regularStep === 1 ? onClose : () => setRegularStep(1)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  {regularStep === 1 ? t("cancel") : t("stepBack")}
                </button>
                {(!initialPosting || initialPosting.status === "draft") && (
                  <button
                    type="button"
                    onClick={async () => {
                      setSavingDraft(true);
                      try {
                        const values = formik.values;
                        const baseSalary = parseSalaryToInt(values.baseSalary);
                        const averageTotalCompensation = parseSalaryToInt(values.averageTotalCompensation);
                        const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
                          ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
                          : null;
                        const averageDealSize = hasText(values.averageDealSize)
                          ? Number(values.averageDealSize.replace(/,/g, "").trim())
                          : null;

                        const payload: EmployerJobPostingPayload & { status?: "DRAFT" } = {
                          title: values.title.trim() || t("draftUntitled"),
                          description: hasText(values.description) ? values.description.trim() : null,
                          requiredExperience: hasText(values.requiredExperience) ? values.requiredExperience : null,
                          adVisibility: hasText(values.adVisibility) ? values.adVisibility : null,
                          adDuration: hasText(values.adDuration) ? Number(values.adDuration) : null,
                          minimumRequirements: hasText(values.minimumRequirements)
                            ? values.minimumRequirements.trim()
                            : null,
                          jobRegion: hasText(values.jobRegion) ? values.jobRegion : null,
                          salesInteractionFormat: hasText(values.salesInteractionFormat)
                            ? values.salesInteractionFormat
                            : null,
                          employmentScope: hasText(values.employmentScope) ? values.employmentScope : null,
                          languagesRequired: serializeMultiSelect(values.languagesRequired),
                          employmentType: hasText(values.employmentType) ? values.employmentType : null,
                          customerTypes: serializeMultiSelect(values.customerTypes),
                          leadOrigin: serializeMultiSelect(values.leadOrigin),
                          baseSalary,
                          averageTotalCompensation,
                          hideBaseSalary: values.hideBaseSalary,
                          hideAverageTotalCompensation: values.hideAverageTotalCompensation,
                          keyResponsibilities: hasText(values.keyResponsibilities)
                            ? values.keyResponsibilities.trim()
                            : null,
                          workLocation: hasText(values.workLocation) ? values.workLocation.trim() : null,
                          daysWorkingHoursRange: serializeMultiSelect(values.daysWorkingHoursRange),
                          productsServicesSold: hasText(values.productsServicesSold)
                            ? values.productsServicesSold.trim()
                            : null,
                          averageTenureSalesReps: hasText(values.averageTenureSalesReps)
                            ? values.averageTenureSalesReps.trim()
                            : null,
                          averageDealSize: averageDealSize != null ? Math.round(averageDealSize) : null,
                          maximumTotalCompensation:
                            maximumTotalCompensation != null ? Math.round(maximumTotalCompensation) : null,
                          trainingProgramAvailable: hasText(values.trainingProgramAvailable)
                            ? values.trainingProgramAvailable.trim()
                            : null,
                          trainingProgramDuration: hasText(values.trainingProgramDuration)
                            ? values.trainingProgramDuration.trim()
                            : null,
                          salesDepartmentTenure: hasText(values.salesDepartmentTenure)
                            ? values.salesDepartmentTenure.trim()
                            : null,
                          salesDepartmentSize: hasText(values.salesDepartmentSize)
                            ? values.salesDepartmentSize.trim()
                            : null,
                          salesManagerTenure: hasText(values.salesManagerTenure) ? values.salesManagerTenure.trim() : null,
                          companyTenure: hasText(values.companyTenure) ? values.companyTenure.trim() : null,
                          salesMethodology: hasText(values.salesMethodology) ? values.salesMethodology : null,
                          salesRepBenefitsPerks: hasText(values.salesRepBenefitsPerks)
                            ? values.salesRepBenefitsPerks.trim()
                            : null,
                          kpisMeasurements: serializeMultiSelect(values.kpisMeasurements),
                          coachingRoutineCoachType: hasText(values.coachingRoutineCoachType)
                            ? values.coachingRoutineCoachType
                            : null,
                          editorMode: editorView === "regular" ? "REGULAR" : "ADVANCED",
                          status: "DRAFT",
                        };

                        await onSubmit(payload);
                      } catch (error) {
                        toast.error(t("errorDraftSaveFailed"));
                      } finally {
                        setSavingDraft(false);
                      }
                    }}
                    disabled={savingDraft || publishing}
                    className={`flex min-w-[120px] items-center justify-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-medium cursor-pointer transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-70 ${savingDraft
                      ? "border-slate-400 bg-slate-400 text-white shadow-inner"
                      : "border-slate-200 bg-white text-slate-600 shadow-sm enabled:hover:bg-slate-50 enabled:hover:border-slate-300 enabled:hover:shadow active:scale-[0.98]"
                      }`}
                  >
                    {savingDraft ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      t("saveDraft")
                    )}
                  </button>
                )}
                {regularStep === 1 ? (
                <button
                  type="button"
                  onClick={async () => {
                    await formik.setTouched(
                      {
                        ...formik.touched,
                        ...REGULAR_STEP_1_FIELDS.reduce((acc, key) => {
                          acc[key] = true;
                          return acc;
                        }, {} as Record<string, boolean>),
                      },
                      true,
                    );
                    const errors = await formik.validateForm();
                    const stepErrors = REGULAR_STEP_1_FIELDS.filter(
                      (key) => (errors as Record<string, unknown>)[key],
                    );
                    if (stepErrors.length > 0) {
                      focusFirstInvalidField(REGULAR_STEP_1_FIELDS, errors as Record<string, unknown>);
                      return;
                    }
                    setRegularStep(2);
                  }}
                  className="rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 hover:bg-[#1a38c7] hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  {t("stepNext")}
                </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await formik.setTouched(
                          REGULAR_FIELDS.reduce((acc, key) => {
                            acc[key] = true;
                            return acc;
                          }, {} as Record<string, boolean>),
                        );
                        const errors = await formik.validateForm();
                        const hasErrors = REGULAR_FIELDS.some((key) => (errors as Record<string, unknown>)[key]);
                        if (hasErrors) {
                          focusFirstInvalidFieldRegular(
                            errors as Record<string, unknown>,
                            regularStep,
                            setRegularStep,
                          );
                          return;
                        }

                        const isPublished = initialPosting && (initialPosting.status === "live" || initialPosting.status === "closed" || initialPosting.status === "expired");
                        // `pending_payment` is functionally a draft from the editor's POV: the
                        // ad isn't live yet, so Publish should save current edits then push it
                        // through the publish flow just like a true draft.
                        const isDraft = initialPosting && (initialPosting.status === "draft" || initialPosting.status === "pending_payment");
                        const isNewJob = !initialPosting;

                        setPublishing(true);
                        try {
                          const values = formik.values;
                          const baseSalary = parseSalaryToInt(values.baseSalary);
                          const averageTotalCompensation = parseSalaryToInt(values.averageTotalCompensation);
                          const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
                            ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
                            : null;
                          const averageDealSize = hasText(values.averageDealSize)
                            ? Number(values.averageDealSize.replace(/,/g, "").trim())
                            : null;

                          const payload: EmployerJobPostingPayload = {
                            title: values.title.trim(),
                            description: hasText(values.description) ? values.description.trim() : null,
                            requiredExperience: hasText(values.requiredExperience) ? values.requiredExperience : null,
                            adVisibility: hasText(values.adVisibility) ? values.adVisibility : null,
                            adDuration: hasText(values.adDuration) ? Number(values.adDuration) : null,
                            minimumRequirements: hasText(values.minimumRequirements)
                              ? values.minimumRequirements.trim()
                              : null,
                            jobRegion: hasText(values.jobRegion) ? values.jobRegion : null,
                            salesInteractionFormat: hasText(values.salesInteractionFormat)
                              ? values.salesInteractionFormat
                              : null,
                            employmentScope: hasText(values.employmentScope) ? values.employmentScope : null,
                            languagesRequired: serializeMultiSelect(values.languagesRequired),
                            employmentType: hasText(values.employmentType) ? values.employmentType : null,
                            customerTypes: serializeMultiSelect(values.customerTypes),
                            leadOrigin: serializeMultiSelect(values.leadOrigin),
                            baseSalary,
                            averageTotalCompensation,
                            hideBaseSalary: values.hideBaseSalary,
                            hideAverageTotalCompensation: values.hideAverageTotalCompensation,
                            keyResponsibilities: hasText(values.keyResponsibilities)
                              ? values.keyResponsibilities.trim()
                              : null,
                            workLocation: hasText(values.workLocation) ? values.workLocation.trim() : null,
                            daysWorkingHoursRange: serializeMultiSelect(values.daysWorkingHoursRange),
                            productsServicesSold: hasText(values.productsServicesSold)
                              ? values.productsServicesSold.trim()
                              : null,
                            averageTenureSalesReps: hasText(values.averageTenureSalesReps)
                              ? values.averageTenureSalesReps.trim()
                              : null,
                            averageDealSize: averageDealSize != null ? Math.round(averageDealSize) : null,
                            maximumTotalCompensation:
                              maximumTotalCompensation != null ? Math.round(maximumTotalCompensation) : null,
                            trainingProgramAvailable: hasText(values.trainingProgramAvailable)
                              ? values.trainingProgramAvailable.trim()
                              : null,
                            trainingProgramDuration: hasText(values.trainingProgramDuration)
                              ? values.trainingProgramDuration.trim()
                              : null,
                            salesDepartmentTenure: hasText(values.salesDepartmentTenure)
                              ? values.salesDepartmentTenure.trim()
                              : null,
                            salesDepartmentSize: hasText(values.salesDepartmentSize)
                              ? values.salesDepartmentSize.trim()
                              : null,
                            salesManagerTenure: hasText(values.salesManagerTenure) ? values.salesManagerTenure.trim() : null,
                            companyTenure: hasText(values.companyTenure) ? values.companyTenure.trim() : null,
                            salesMethodology: hasText(values.salesMethodology) ? values.salesMethodology : null,
                            salesRepBenefitsPerks: hasText(values.salesRepBenefitsPerks)
                              ? values.salesRepBenefitsPerks.trim()
                              : null,
                            kpisMeasurements: serializeMultiSelect(values.kpisMeasurements),
                            coachingRoutineCoachType: hasText(values.coachingRoutineCoachType)
                              ? values.coachingRoutineCoachType
                              : null,
                            editorMode: editorView === "regular" ? "REGULAR" : "ADVANCED",
                          };

                          let jobId: string | null;

                          if (isPublished) {
                            await onSubmit(payload);
                            jobId = initialPosting.id;
                            onClose();
                          } else if (isDraft) {
                            await onSubmit(payload);
                            jobId = initialPosting.id;

                            if (onPublish && jobId) {
                              await onPublish(jobId, payload.adDuration === 4 ? 4 : 2);
                            }
                            onClose();
                          } else if (isNewJob) {
                            const savedJobId = await onSubmit({ ...payload, status: "DRAFT" });
                            jobId = savedJobId;

                            if (!jobId) {
                              toast.error(t("errorCreateFailed"));
                              setPublishing(false);
                              return;
                            }

                            if (onPublish) {
                              await onPublish(jobId, payload.adDuration === 4 ? 4 : 2);
                            } else {
                              toast.error(t("errorPublishHandlerUnavailable"));
                            }
                            onClose();
                          }
                        } catch (error) {
                          toast.error(isPublished ? t("errorPublishUpdateFailed") : t("errorPublishFailed"));
                        } finally {
                          setPublishing(false);
                        }
                      }}
                      disabled={submitting || publishing}
                      className="flex min-w-[110px] items-center justify-center gap-2 rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-70 enabled:hover:bg-[#1a38c7] enabled:hover:shadow-lg enabled:hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      {publishing ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        initialPosting && (initialPosting.status === "live" || initialPosting.status === "closed" || initialPosting.status === "expired")
                          ? t("publishUpdate")
                          : t("publish")
                      )}
                    </button>
                    {renderPriceButton()}
                  </>
                )}
              </>
            ) : currentStep === 1 ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const step1Fields = [
                      "title",
                      "requiredExperience",
                      "adVisibility",
                      "adDuration",
                      "description",
                      "keyResponsibilities",
                      "minimumRequirements",
                    ];
                    await formik.setTouched(
                      step1Fields.reduce((acc, key) => {
                        acc[key] = true;
                        return acc;
                      }, {} as Record<string, boolean>),
                      true,
                    );
                    const errors = await formik.validateForm();
                    const step1Errors = step1Fields.filter((key) => (errors as Record<string, unknown>)[key]);
                    if (step1Errors.length > 0) {
                      focusFirstInvalidField(step1Fields, errors as Record<string, unknown>);
                      return;
                    }
                    setCurrentStep(2);
                  }}
                  className="rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 hover:bg-[#1a38c7] hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  {t("stepNext")}
                </button>
              </>
            ) : currentStep === 2 ? (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  {t("stepBack")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const step2Fields = [
                      "jobRegion",
                      "salesInteractionFormat",
                      "employmentScope",
                      "employmentType",
                      "languagesRequired",
                    ];
                    await formik.setTouched(
                      step2Fields.reduce((acc, key) => {
                        acc[key] = true;
                        return acc;
                      }, {} as Record<string, boolean>),
                      true,
                    );
                    const errors = await formik.validateForm();
                    const step2Errors = step2Fields.filter((key) => (errors as Record<string, unknown>)[key]);
                    if (step2Errors.length > 0) {
                      focusFirstInvalidField(step2Fields, errors as Record<string, unknown>);
                      return;
                    }
                    setCurrentStep(3);
                  }}
                  className="rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 hover:bg-[#1a38c7] hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  {t("stepNext")}
                </button>
              </>
            ) : currentStep === 3 ? (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
                >
                  {t("stepBack")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const step3Fields = [
                      "customerTypes",
                      "leadOrigin",
                      "baseSalary",
                      "averageTotalCompensation",
                    ];
                    await formik.setTouched(
                      step3Fields.reduce((acc, key) => {
                        acc[key] = true;
                        return acc;
                      }, {} as Record<string, boolean>),
                      true,
                    );
                    const errors = await formik.validateForm();
                    const step3Errors = step3Fields.filter((key) => (errors as Record<string, unknown>)[key]);
                    if (step3Errors.length > 0) {
                      focusFirstInvalidField(step3Fields, errors as Record<string, unknown>);
                      return;
                    }
                    setCurrentStep(4);
                  }}
                  className="rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 hover:bg-[#1a38c7] hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  {t("stepNext")}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  {t("stepBack")}
                </button>
                {(!initialPosting || initialPosting.status === "draft") && (
                  <button
                    type="button"
                    onClick={async () => {
                      setSavingDraft(true);
                      try {
                        const values = formik.values;
                        const baseSalary = parseSalaryToInt(values.baseSalary);
                        const averageTotalCompensation = parseSalaryToInt(values.averageTotalCompensation);

                        const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
                          ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
                          : null;
                        const averageDealSize = hasText(values.averageDealSize)
                          ? Number(values.averageDealSize.replace(/,/g, "").trim())
                          : null;

                        const payload: EmployerJobPostingPayload & { status?: "DRAFT" } = {
                          title: values.title.trim() || t("draftUntitled"),
                          description: hasText(values.description) ? values.description.trim() : null,
                          requiredExperience: hasText(values.requiredExperience) ? values.requiredExperience : null,
                          adVisibility: hasText(values.adVisibility) ? values.adVisibility : null,
                          adDuration: hasText(values.adDuration) ? Number(values.adDuration) : null,
                          minimumRequirements: hasText(values.minimumRequirements)
                            ? values.minimumRequirements.trim()
                            : null,
                          jobRegion: hasText(values.jobRegion) ? values.jobRegion : null,
                          salesInteractionFormat: hasText(values.salesInteractionFormat)
                            ? values.salesInteractionFormat
                            : null,
                          employmentScope: hasText(values.employmentScope) ? values.employmentScope : null,
                          languagesRequired: serializeMultiSelect(values.languagesRequired),
                          employmentType: hasText(values.employmentType) ? values.employmentType : null,
                          customerTypes: serializeMultiSelect(values.customerTypes),
                          leadOrigin: serializeMultiSelect(values.leadOrigin),
                          baseSalary,
                          averageTotalCompensation,
                          hideBaseSalary: values.hideBaseSalary,
                          hideAverageTotalCompensation: values.hideAverageTotalCompensation,
                          keyResponsibilities: hasText(values.keyResponsibilities)
                            ? values.keyResponsibilities.trim()
                            : null,
                          workLocation: hasText(values.workLocation) ? values.workLocation.trim() : null,
                          daysWorkingHoursRange: serializeMultiSelect(values.daysWorkingHoursRange),
                          productsServicesSold: hasText(values.productsServicesSold)
                            ? values.productsServicesSold.trim()
                            : null,
                          averageTenureSalesReps: hasText(values.averageTenureSalesReps)
                            ? values.averageTenureSalesReps.trim()
                            : null,
                          averageDealSize: averageDealSize != null ? Math.round(averageDealSize) : null,
                          maximumTotalCompensation:
                            maximumTotalCompensation != null ? Math.round(maximumTotalCompensation) : null,
                          trainingProgramAvailable: hasText(values.trainingProgramAvailable)
                            ? values.trainingProgramAvailable.trim()
                            : null,
                          trainingProgramDuration: hasText(values.trainingProgramDuration)
                            ? values.trainingProgramDuration.trim()
                            : null,
                          salesDepartmentTenure: hasText(values.salesDepartmentTenure)
                            ? values.salesDepartmentTenure.trim()
                            : null,
                          salesDepartmentSize: hasText(values.salesDepartmentSize)
                            ? values.salesDepartmentSize.trim()
                            : null,
                          salesManagerTenure: hasText(values.salesManagerTenure) ? values.salesManagerTenure.trim() : null,
                          companyTenure: hasText(values.companyTenure) ? values.companyTenure.trim() : null,
                          salesMethodology: hasText(values.salesMethodology) ? values.salesMethodology : null,
                          salesRepBenefitsPerks: hasText(values.salesRepBenefitsPerks)
                            ? values.salesRepBenefitsPerks.trim()
                            : null,
                          kpisMeasurements: serializeMultiSelect(values.kpisMeasurements),
                          coachingRoutineCoachType: hasText(values.coachingRoutineCoachType)
                            ? values.coachingRoutineCoachType
                            : null,
                          editorMode: "ADVANCED",
                          status: "DRAFT",
                        };

                        await onSubmit(payload);
                      } catch (error) {
                        toast.error(t("errorDraftSaveFailed"));
                      } finally {
                        setSavingDraft(false);
                      }
                    }}
                    disabled={savingDraft || publishing}
                    className={`flex min-w-[120px] items-center justify-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-medium cursor-pointer transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-70 ${savingDraft
                      ? "border-slate-400 bg-slate-400 text-white shadow-inner"
                      : "border-slate-200 bg-white text-slate-600 shadow-sm enabled:hover:bg-slate-50 enabled:hover:border-slate-300 enabled:hover:shadow active:scale-[0.98]"
                      }`}
                  >
                    {savingDraft ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      t("saveDraft")
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await formik.setTouched(
                      Object.keys(formik.values).reduce(
                        (acc, key) => {
                          acc[key] = true;
                          return acc;
                        },
                        {} as Record<string, boolean>,
                      ),
                      true,
                    );
                    const errors = await formik.validateForm();
                    if (Object.keys(errors).length > 0) {
                      focusFirstInvalidFieldAdvanced(
                        errors as Record<string, unknown>,
                        currentStep,
                        setCurrentStep,
                      );
                      return;
                    }

                    const isPublished = initialPosting && (initialPosting.status === "live" || initialPosting.status === "closed" || initialPosting.status === "expired");
                    // `pending_payment` is functionally a draft from the editor's POV: the
                    // ad isn't live yet, so Publish should save current edits then push it
                    // through the publish flow just like a true draft.
                    const isDraft = initialPosting && (initialPosting.status === "draft" || initialPosting.status === "pending_payment");
                    const isNewJob = !initialPosting;

                    setPublishing(true);
                    try {
                      const values = formik.values;
                      const baseSalary = parseSalaryToInt(values.baseSalary);
                      const averageTotalCompensation = parseSalaryToInt(values.averageTotalCompensation);
                      const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
                        ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
                        : null;
                      const averageDealSize = hasText(values.averageDealSize)
                        ? Number(values.averageDealSize.replace(/,/g, "").trim())
                        : null;

                      const payload: EmployerJobPostingPayload = {
                        title: values.title.trim(),
                        description: hasText(values.description) ? values.description.trim() : null,
                        requiredExperience: hasText(values.requiredExperience) ? values.requiredExperience : null,
                        adVisibility: hasText(values.adVisibility) ? values.adVisibility : null,
                        adDuration: hasText(values.adDuration) ? Number(values.adDuration) : null,
                        minimumRequirements: hasText(values.minimumRequirements)
                          ? values.minimumRequirements.trim()
                          : null,
                        jobRegion: hasText(values.jobRegion) ? values.jobRegion : null,
                        salesInteractionFormat: hasText(values.salesInteractionFormat)
                          ? values.salesInteractionFormat
                          : null,
                        employmentScope: hasText(values.employmentScope) ? values.employmentScope : null,
                        languagesRequired: serializeMultiSelect(values.languagesRequired),
                        employmentType: hasText(values.employmentType) ? values.employmentType : null,
                        customerTypes: serializeMultiSelect(values.customerTypes),
                        leadOrigin: serializeMultiSelect(values.leadOrigin),
                        baseSalary,
                        averageTotalCompensation,
                        hideBaseSalary: values.hideBaseSalary,
                        hideAverageTotalCompensation: values.hideAverageTotalCompensation,
                        keyResponsibilities: hasText(values.keyResponsibilities)
                          ? values.keyResponsibilities.trim()
                          : null,
                        workLocation: hasText(values.workLocation) ? values.workLocation.trim() : null,
                        daysWorkingHoursRange: serializeMultiSelect(values.daysWorkingHoursRange),
                        productsServicesSold: hasText(values.productsServicesSold)
                          ? values.productsServicesSold.trim()
                          : null,
                        averageTenureSalesReps: hasText(values.averageTenureSalesReps)
                          ? values.averageTenureSalesReps.trim()
                          : null,
                        averageDealSize: averageDealSize != null ? Math.round(averageDealSize) : null,
                        maximumTotalCompensation:
                          maximumTotalCompensation != null ? Math.round(maximumTotalCompensation) : null,
                        trainingProgramAvailable: hasText(values.trainingProgramAvailable)
                          ? values.trainingProgramAvailable.trim()
                          : null,
                        trainingProgramDuration: hasText(values.trainingProgramDuration)
                          ? values.trainingProgramDuration.trim()
                          : null,
                        salesDepartmentTenure: hasText(values.salesDepartmentTenure)
                          ? values.salesDepartmentTenure.trim()
                          : null,
                        salesDepartmentSize: hasText(values.salesDepartmentSize)
                          ? values.salesDepartmentSize.trim()
                          : null,
                        salesManagerTenure: hasText(values.salesManagerTenure) ? values.salesManagerTenure.trim() : null,
                        companyTenure: hasText(values.companyTenure) ? values.companyTenure.trim() : null,
                        salesMethodology: hasText(values.salesMethodology) ? values.salesMethodology : null,
                        salesRepBenefitsPerks: hasText(values.salesRepBenefitsPerks)
                          ? values.salesRepBenefitsPerks.trim()
                          : null,
                        kpisMeasurements: serializeMultiSelect(values.kpisMeasurements),
                        coachingRoutineCoachType: hasText(values.coachingRoutineCoachType)
                          ? values.coachingRoutineCoachType
                          : null,
                      };

                      let jobId: string | null;

                      if (isPublished) {
                        await onSubmit(payload);
                        jobId = initialPosting.id;
                        onClose();
                      } else if (isDraft) {
                        await onSubmit(payload);
                        jobId = initialPosting.id;

                        if (onPublish && jobId) {
                          await onPublish(jobId, payload.adDuration === 4 ? 4 : 2);
                        }
                        onClose();
                      } else if (isNewJob) {
                        const savedJobId = await onSubmit(payload);
                        jobId = savedJobId;

                        if (!jobId) {
                          toast.error(t("errorCreateFailed"));
                          setPublishing(false);
                          return;
                        }

                        if (onPublish) {
                          await onPublish(jobId, payload.adDuration === 4 ? 4 : 2);
                        } else {
                          toast.error(t("errorPublishHandlerUnavailable"));
                        }
                        onClose();
                      }
                    } catch (error) {
                      toast.error(isPublished ? t("errorPublishUpdateFailed") : t("errorPublishFailed"));
                    } finally {
                      setPublishing(false);
                    }
                  }}
                  disabled={submitting || publishing}
                  className="flex min-w-[110px] items-center justify-center gap-2 rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-70 enabled:hover:bg-[#1a38c7] enabled:hover:shadow-lg enabled:hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  {publishing ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    initialPosting && (initialPosting.status === "live" || initialPosting.status === "closed" || initialPosting.status === "expired")
                      ? t("publishUpdate")
                      : t("publish")
                  )}
                </button>
                {renderPriceButton()}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Quick-buy: opened from the price button. Rendered outside the
          (transformed) dialog panel so its fixed positioning is relative
          to the viewport. The editor — and the draft in it — stays open
          underneath; after payment the price button flips to "from your
          package" once the webhook credits the purchase. */}
      <BuyPostsDialog
        open={buyDialogOpen}
        variant="quickBuy"
        durationWeeks={selectedDurationWeeks ?? 2}
        onClose={() => setBuyDialogOpen(false)}
        onPurchased={(purchase) => {
          if (purchase.adWeeks === 2 || purchase.adWeeks === 4) {
            void creditStatus.pollUntilCredited(purchase.adWeeks);
          }
        }}
      />

      {aiFillModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]" dir="rtl">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F7FF]">
                <MagicStar className="h-5 w-5 text-[#2146f5]" />
              </div>
              <h2 className="text-lg font-semibold">{t("aiModalTitle")}</h2>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {t("aiModalBody")}
            </p>
            <textarea
              value={aiFillDescription}
              onChange={(e) => setAiFillDescription(e.target.value)}
              placeholder={t("aiModalPlaceholder")}
              rows={10}
              className="mt-3 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              disabled={aiFillLoading}
            />
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setAiFillModalOpen(false);
                  setAiFillDescription("");
                }}
                disabled={aiFillLoading}
                className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={aiFillLoading || !aiFillDescription.trim()}
                onClick={async () => {
                  setAiFillLoading(true);
                  try {
                    const res = await fetch("/api/jobs/ai-fill", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ description: aiFillDescription.trim(), locale }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      toast.error(data?.error ?? t("aiErrorFailed"));
                      return;
                    }
                    const merged: FormState = {
                      ...emptyState,
                      ...data,
                      languagesRequired: Array.isArray(data.languagesRequired) ? data.languagesRequired : [],
                      customerTypes: Array.isArray(data.customerTypes) ? data.customerTypes : [],
                      leadOrigin: Array.isArray(data.leadOrigin) ? data.leadOrigin : [],
                      daysWorkingHoursRange: Array.isArray(data.daysWorkingHoursRange) ? data.daysWorkingHoursRange : [],
                      kpisMeasurements: Array.isArray(data.kpisMeasurements) ? data.kpisMeasurements : [],
                      trainingProgramAvailable: normalizeTrainingProgramAvailableInput(
                        (data as { trainingProgramAvailable?: string }).trainingProgramAvailable,
                      ),
                    };
                    formik.setValues(merged);
                    setAiFillModalOpen(false);
                    setAiFillDescription("");
                    toast.success(t("aiSuccessFilled"));
                  } catch {
                    toast.error(t("aiErrorFailed"));
                  } finally {
                    setAiFillLoading(false);
                  }
                }}
                className="flex min-w-[110px] items-center justify-center gap-2 rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-70 enabled:hover:bg-[#1a38c7] enabled:hover:shadow-lg enabled:hover:-translate-y-0.5"
              >
                {aiFillLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  t("aiGenerate")
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {
        publishConfirmOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0b102c]/55 p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]" dir="rtl">
              <div className="flex flex-col items-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-blue-500">
                  <Rocket className="h-8 w-8 text-white" />
                </div>
                <h2 className="mt-4 text-center text-lg font-semibold">{t("publishConfirmTitle")}</h2>
                <p className="mt-2 text-center text-sm text-slate-600">
                  {t("publishConfirmBody")}
                </p>
                {!hasText(formik.values.baseSalary) && !hasText(formik.values.averageTotalCompensation) && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800">
                    {t("publishWarningNoSalary")}
                  </p>
                )}
              </div>

              {/* justify-end in RTL = actions on the LEFT (confirm leftmost). */}
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPublishConfirmOpen(false);
                  }}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  {t("publishConfirmGoBack")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setPublishing(true);
                    try {
                      const values = formik.values;
                      const baseSalary = parseSalaryToInt(values.baseSalary);
                      const averageTotalCompensation = parseSalaryToInt(
                        values.averageTotalCompensation,
                      );
                      const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
                        ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
                        : null;
                      const averageDealSize = hasText(values.averageDealSize)
                        ? Number(values.averageDealSize.replace(/,/g, "").trim())
                        : null;

                      const payload: EmployerJobPostingPayload & { status?: "DRAFT" } = {
                        title: values.title.trim(),
                        description: hasText(values.description) ? values.description.trim() : null,
                        requiredExperience: hasText(values.requiredExperience) ? values.requiredExperience : null,
                        adVisibility: hasText(values.adVisibility) ? values.adVisibility : null,
                        adDuration: hasText(values.adDuration) ? Number(values.adDuration) : null,
                        minimumRequirements: hasText(values.minimumRequirements)
                          ? values.minimumRequirements.trim()
                          : null,
                        jobRegion: hasText(values.jobRegion) ? values.jobRegion : null,
                        salesInteractionFormat: hasText(values.salesInteractionFormat)
                          ? values.salesInteractionFormat
                          : null,
                        employmentScope: hasText(values.employmentScope) ? values.employmentScope : null,
                        languagesRequired: serializeMultiSelect(values.languagesRequired),
                        employmentType: hasText(values.employmentType) ? values.employmentType : null,
                        customerTypes: serializeMultiSelect(values.customerTypes),
                        leadOrigin: serializeMultiSelect(values.leadOrigin),
                        baseSalary,
                        averageTotalCompensation,
                        hideBaseSalary: values.hideBaseSalary,
                        hideAverageTotalCompensation: values.hideAverageTotalCompensation,
                        keyResponsibilities: hasText(values.keyResponsibilities)
                          ? values.keyResponsibilities.trim()
                          : null,
                        workLocation: hasText(values.workLocation) ? values.workLocation.trim() : null,
                        daysWorkingHoursRange: serializeMultiSelect(values.daysWorkingHoursRange),
                        productsServicesSold: hasText(values.productsServicesSold)
                          ? values.productsServicesSold.trim()
                          : null,
                        averageTenureSalesReps: hasText(values.averageTenureSalesReps)
                          ? values.averageTenureSalesReps.trim()
                          : null,
                        averageDealSize: averageDealSize != null ? Math.round(averageDealSize) : null,
                        maximumTotalCompensation:
                          maximumTotalCompensation != null ? Math.round(maximumTotalCompensation) : null,
                        trainingProgramAvailable: hasText(values.trainingProgramAvailable)
                          ? values.trainingProgramAvailable.trim()
                          : null,
                        trainingProgramDuration: hasText(values.trainingProgramDuration)
                          ? values.trainingProgramDuration.trim()
                          : null,
                        salesDepartmentTenure: hasText(values.salesDepartmentTenure)
                          ? values.salesDepartmentTenure.trim()
                          : null,
                        salesDepartmentSize: hasText(values.salesDepartmentSize)
                          ? values.salesDepartmentSize.trim()
                          : null,
                        salesManagerTenure: hasText(values.salesManagerTenure) ? values.salesManagerTenure.trim() : null,
                        companyTenure: hasText(values.companyTenure) ? values.companyTenure.trim() : null,
                        salesMethodology: hasText(values.salesMethodology) ? values.salesMethodology : null,
                        salesRepBenefitsPerks: hasText(values.salesRepBenefitsPerks)
                          ? values.salesRepBenefitsPerks.trim()
                          : null,
                        kpisMeasurements: serializeMultiSelect(values.kpisMeasurements),
                        coachingRoutineCoachType: hasText(values.coachingRoutineCoachType)
                          ? values.coachingRoutineCoachType
                          : null,
                        editorMode: editorView === "regular" ? "REGULAR" : "ADVANCED",
                        status: "DRAFT",
                      };

                      const savedJobId = await onSubmit(payload);

                      const jobId = initialPosting?.id || savedJobId;

                      if (!jobId) {
                        toast.error(t("errorPublishJobId"));
                        setPublishing(false);
                        setPublishConfirmOpen(false);
                        return;
                      }

                      if (onPublish) {
                        await onPublish(jobId, payload.adDuration === 4 ? 4 : 2);
                      } else {
                        toast.error(t("errorPublishHandlerUnavailable"));
                      }

                      setPublishConfirmOpen(false);
                      onClose();
                    } catch (error) {
                      toast.error(t("errorPublishFailed"));
                    } finally {
                      setPublishing(false);
                    }
                  }}
                  disabled={publishing}
                  className="inline-flex min-w-[120px] items-center justify-center gap-2 rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-70 enabled:hover:bg-[#1a38c7] enabled:hover:shadow-lg enabled:hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  {publishing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    t("publishConfirmYes")
                  )}
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
}
