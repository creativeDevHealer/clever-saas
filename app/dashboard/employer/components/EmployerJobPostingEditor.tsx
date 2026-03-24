"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, ChevronDown, Loader2, Rocket, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useFormik } from "formik";
import * as Yup from "yup";

import { type EmployerPosting } from "./ads-types";
import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";

export type EmployerJobPostingPayload = {
  title: string;
  description: string | null;
  requiredExperience: string | null;
  adVisibility: string | null;
  adDuration: number | null;
  minimumRequirements: string | null;
  jobRegion: string | null;
  salesInteractionFormat: string | null;
  employmentScope: string | null;
  languagesRequired: string | null;
  employmentType: string | null;
  customerTypes: string | null;
  leadOrigin: string | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  keyResponsibilities: string | null;
  workLocation: string | null;
  daysWorkingHoursRange: string | null;
  productsServicesSold: string | null;
  averageTenureSalesReps: string | null;
  averageDealSize: number | null;
  maximumTotalCompensation: number | null;
  trainingProgramAvailable: string | null;
  trainingProgramDuration: string | null;
  salesDepartmentTenure: string | null;
  salesDepartmentSize: string | null;
  salesManagerTenure: string | null;
  companyTenure: string | null;
  salesMethodology: string | null;
  salesRepBenefitsPerks: string | null;
  kpisMeasurements: string | null;
  coachingRoutineCoachType: string | null;
  editorMode?: "REGULAR" | "ADVANCED";
};

type EmployerJobPostingEditorProps = {
  open: boolean;
  mode: "create" | "edit";
  initialPosting?: EmployerPosting | null;
  submitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (payload: EmployerJobPostingPayload & { status?: "DRAFT" }) => Promise<string | null>;
  onPublish?: (postingId: string) => Promise<void>;
};

const requiredExperienceOptions = [
  { value: "no_experience", label: "No experience" },
  { value: "up_to_1_year", label: "Up to 1 year of experience" },
  { value: "up_to_2_years", label: "Up to 2 years of experience" },
  { value: "up_to_3_years", label: "Up to 3 years of experience" },
  { value: "more_than_3_years", label: "More than 3 years of experience" },
];

const adVisibilityOptions = [
  { value: "Public", label: "Public" },
  { value: "Anonymous", label: "Anonymous" },
];

const adDurationOptions = [
  { value: "2", label: "2 weeks" },
  { value: "4", label: "4 weeks" },
];

const salesInteractionFormatOptions = [
  { value: "phone", label: "Phone" },
  { value: "frontline", label: "Frontline (In-person)" },
  { value: "hybrid", label: "Hybrid (In-person + Phone)" },
  { value: "field_sales", label: "Field Sales" },
  { value: "retail_floor_sales", label: "Retail Floor Sales" },
  { value: "sales_manager", label: "Sales Manager (Team/Department)" },
];

const employmentScopeOptions = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "shifts", label: "Shifts" },
  { value: "flexible", label: "Flexible" },
];

const daysWorkingHoursRangeOptions = [
  { value: "sunday_thursday", label: "Sunday–Thursday" },
  { value: "sunday_friday", label: "Sunday–Friday" },
  { value: "monday_friday", label: "Monday–Friday" },
  { value: "alternating_saturdays", label: "Alternating Saturdays" },
  { value: "alternating_fridays", label: "Alternating Fridays" },
  { value: "9-18", label: "9-18" },
  { value: "9-17", label: "9-17" },
  { value: "10-18", label: "10-18" },
  { value: "8-17", label: "8-17" },
  { value: "morning_shift", label: "Morning shift" },
  { value: "evening_shift", label: "Evening shift" },
  { value: "flexible_hours", label: "Flexible hours throughout the day" },
];

const salesMethodologyOptions = [
  { value: "empathetic", label: "Empathetic" },
  { value: "assertive", label: "Assertive" },
  { value: "flexible", label: "Flexible / No fixed method" },
];

const kpisMeasurementsOptions = [
  { value: "conversion_rate", label: "Conversion rate" },
  { value: "monthly_sales_targets", label: "Monthly sales targets" },
  { value: "daily_sales_targets", label: "Daily sales targets" },
  { value: "daily_call_volume", label: "Daily call volume" },
  { value: "average_call_duration", label: "Average call duration" },
  { value: "deal_cancellation_rate", label: "Deal cancellation rate" },
  { value: "number_of_meetings_scheduled", label: "Number of meetings scheduled" },
  { value: "number_of_meetings_completed", label: "Number of meetings completed (held)" },
  { value: "number_of_leads_in_pipeline", label: "Number of leads in pipeline" },
  { value: "number_of_quotes_proposals_sent", label: "Number of quotes/proposals sent" },
  { value: "customer_satisfaction", label: "Customer satisfaction" },
  { value: "other", label: "Other" },
];

const coachingRoutineCoachTypeOptions = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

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

function createJobPostingValidationSchema(editorView: "regular" | "advanced") {
  return Yup.object({
    title: Yup.string().required("Job title is required").min(2, "Job title must be at least 2 characters"),
    description: Yup.string().nullable(),
    requiredExperience: Yup.string().required("Required experience is required"),
    adVisibility: Yup.string().required("Ad visibility is required"),
    adDuration: Yup.string().required("Ad duration is required"),
    minimumRequirements:
      editorView === "advanced"
        ? Yup.string().required("Minimum requirements is required")
        : Yup.string().nullable(),
    jobRegion: Yup.string().required("Job region is required"),
    salesInteractionFormat: Yup.string().required("Sales interaction format is required"),
    employmentScope: Yup.string().required("Employment scope is required"),
    languagesRequired: Yup.array().of(Yup.string()).min(1, "At least one language is required"),
    employmentType: Yup.string().required("Employment type is required"),
    customerTypes: Yup.array().of(Yup.string()).min(1, "At least one customer type is required"),
    leadOrigin: Yup.array().of(Yup.string()).min(1, "At least one lead origin is required"),
    baseSalary: Yup.string()
      .required("Base salary is required")
      .test("is-number", "Base salary must be a valid number", (value) => {
        if (!value) return false;
        const num = Number(value.replace(/,/g, "").trim());
        return Number.isFinite(num) && num >= 0;
      }),
    averageTotalCompensation: Yup.string()
      .required("Average total compensation is required")
      .test("is-number", "Average total compensation must be a valid number", (value) => {
        if (!value) return false;
        const num = Number(value.replace(/,/g, "").trim());
        return Number.isFinite(num) && num >= 0;
      })
      .test("greater-than-base", "Average total compensation must be greater than or equal to base salary", function (value) {
        const baseSalary = this.parent.baseSalary;
        if (!value || !baseSalary) return true;
        const avgComp = Number(value.replace(/,/g, "").trim());
        const base = Number(baseSalary.replace(/,/g, "").trim());
        if (!Number.isFinite(avgComp) || !Number.isFinite(base)) return true;
        return avgComp >= base;
      }),
    keyResponsibilities:
      editorView === "advanced"
        ? Yup.string().required("Key responsibilities is required")
        : Yup.string().nullable(),
    workLocation: Yup.string().nullable(),
    daysWorkingHoursRange: Yup.array().of(Yup.string()).nullable(),
    productsServicesSold: Yup.string().nullable(),
    averageTenureSalesReps: Yup.string().nullable(),
    averageDealSize: Yup.string().nullable().test("is-number", "Average deal size must be a valid number", (value) => {
      if (!value) return true;
      const num = Number(value.replace(/,/g, "").trim());
      return Number.isFinite(num) && num >= 0;
    }),
    maximumTotalCompensation: Yup.string().nullable().test("is-number", "Maximum total compensation must be a valid number", (value) => {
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

function RequiredFieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-sm font-medium text-slate-700 mt-0.5">{children}</span>
      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-white">
        <AlertCircle className="h-4 w-4 text-slate-400" />
      </div>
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
  placeholder = "Select",
  className = "",
  error = false,
  formField,
}: AnimatedSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayValue = selectedOption?.label || placeholder;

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
        <ChevronDown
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
                {selected && <Check className="h-4 w-4 text-[#2146f5]" />}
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
  placeholder = "Select",
  className = "",
  error = false,
  formField,
}: AnimatedMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayValue =
    selectedOptions.length > 0
      ? selectedOptions.map((opt) => opt.label).join(", ")
      : placeholder;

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
        className={`mt-2 flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"
          }`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <span className={`min-w-0 flex-1 truncate text-right ${selectedOptions.length > 0 ? "text-slate-900" : "text-slate-500"}`} title={displayValue}>
          {displayValue}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""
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
            const selected = value.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleOption(option.value)}
                className={`flex w-full items-center justify-between px-3 py-2.5 text-sm transition-colors ${selected
                  ? "bg-[#F4F7FF] text-slate-900 font-medium"
                  : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                role="option"
                aria-selected={selected}
              >
                <span>{option.label}</span>
                {selected && <Check className="h-4 w-4 text-[#2146f5]" />}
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
  const [editorView, setEditorView] = useState<"regular" | "advanced">("regular");
  const [aiFillModalOpen, setAiFillModalOpen] = useState(false);
  const [aiFillDescription, setAiFillDescription] = useState("");
  const [aiFillLoading, setAiFillLoading] = useState(false);

  const validationSchema = useMemo(
    () => createJobPostingValidationSchema(editorView),
    [editorView],
  );

  const formik = useFormik<FormState>({
    initialValues: buildInitialForm(initialPosting),
    validationSchema,
    enableReinitialize: true,
    validateOnChange: false,
    validateOnBlur: false,
    onSubmit: (values, { setSubmitting }) => {
      const baseSalary = Number(values.baseSalary.replace(/,/g, "").trim());
      const averageTotalCompensation = Number(
        values.averageTotalCompensation.replace(/,/g, "").trim(),
      );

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
        baseSalary: Math.round(baseSalary),
        averageTotalCompensation: Math.round(averageTotalCompensation),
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

  useEffect(() => {
    if (open) {
      setCurrentStep(1);
      if (initialPosting) {
        const initialValues = buildInitialForm(initialPosting);
        formik.setValues(initialValues);
        formik.setTouched({});
        formik.setErrors({});
      }
    }
  }, [initialPosting, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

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

  if (!shouldRender) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        className={`absolute inset-0 cursor-default bg-[#0b102c]/55 transition-opacity duration-300 ${isVisible ? "opacity-100" : "opacity-0"
          }`}
        type="button"
        onClick={onClose}
        aria-label="Close dialog"
      />
      <div
        className={`relative z-10 flex h-full max-h-[90vh] w-full max-w-4xl flex-col rounded-[32px] bg-white text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] transition-all duration-300 ${isVisible
          ? "translate-y-0 scale-100 opacity-100"
          : "translate-y-4 scale-95 opacity-0"
          }`}
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-6" dir="rtl">
          <div className="text-right">
            <h2 className="text-xl font-semibold">
              {mode === "create" ? "Create job posting" : "Edit job posting"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {editorView === "regular"
                ? "Job information & mandatory criteria"
                : `Step ${currentStep} of 4 · ${currentStep === 1 ? "Job basics & ad" : currentStep === 2 ? "Location & work setup" : currentStep === 3 ? "Role & compensation" : "Team & benefits"}`
              }
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAiFillModalOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100/80 px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/80 hover:border-slate-300 cursor-pointer"
              dir="rtl"
            >
              <Sparkles className="h-4 w-4" />
              Fill with AI
            </button>
            <div className="flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5" role="group" aria-label="Editor view">
              <button
                type="button"
                onClick={() => setEditorView("regular")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${editorView === "regular" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                Regular
              </button>
              <button
                type="button"
                onClick={() => setEditorView("advanced")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${editorView === "advanced" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                Advanced
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <form id="job-posting-form" className="space-y-5" onSubmit={formik.handleSubmit} dir="rtl">
            {editorView === "regular" && (
              <div className="grid gap-4 md:grid-cols-2">
                <label>
                  <RequiredFieldLabel>Job Title</RequiredFieldLabel>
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
                    placeholder="Type Here"
                  />
                  {formik.touched.title && formik.errors.title && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.title}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel>Required Experience</RequiredFieldLabel>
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
                  <RequiredFieldLabel>Ad Visibility</RequiredFieldLabel>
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
                  <RequiredFieldLabel>Ad Duration</RequiredFieldLabel>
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
                <label className="md:col-span-2">
                  <RequiredFieldLabel>Job Description</RequiredFieldLabel>
                  <textarea
                    name="description"
                    rows={3}
                    value={formik.values.description}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    placeholder="Type Here"
                  />
                </label>
                <label>
                  <RequiredFieldLabel>Job Region</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.jobRegion}
                    options={JOB_REGION_OPTIONS}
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
                  <RequiredFieldLabel>Sales Interaction Format</RequiredFieldLabel>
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
                  <RequiredFieldLabel>Employment Scope</RequiredFieldLabel>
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
                  <RequiredFieldLabel>Employment Type</RequiredFieldLabel>
                  <AnimatedSelect
                    value={formik.values.employmentType}
                    options={EMPLOYMENT_TYPE_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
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
                  <RequiredFieldLabel>Languages Required</RequiredFieldLabel>
                  <AnimatedMultiSelect
                    value={formik.values.languagesRequired}
                    options={LANGUAGE_OPTIONS}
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
                  <RequiredFieldLabel>Customer Type(s)</RequiredFieldLabel>
                  <AnimatedMultiSelect
                    value={formik.values.customerTypes}
                    options={CUSTOMER_TYPE_OPTIONS}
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
                  <RequiredFieldLabel>Lead Origin / Lead Type(s)</RequiredFieldLabel>
                  <AnimatedMultiSelect
                    value={formik.values.leadOrigin}
                    options={LEAD_ORIGIN_OPTIONS}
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
                  <RequiredFieldLabel>Base Salary</RequiredFieldLabel>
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
                    className={`mt-2 h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.baseSalary && formik.errors.baseSalary ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
                    inputMode="numeric"
                    placeholder="Type Here"
                  />
                  {formik.touched.baseSalary && formik.errors.baseSalary && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.baseSalary}</p>
                  )}
                </label>
                <label>
                  <RequiredFieldLabel>Average Total Compensation</RequiredFieldLabel>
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
                    className={`mt-2 h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
                    inputMode="numeric"
                    placeholder="Type Here"
                  />
                  {formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation && (
                    <p className="mt-1 text-xs text-red-600">{formik.errors.averageTotalCompensation}</p>
                  )}
                </label>
              </div>
            )}

            {editorView === "advanced" && currentStep === 1 && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <RequiredFieldLabel>Job Title</RequiredFieldLabel>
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
                      placeholder="Type Here"
                    />
                    {formik.touched.title && formik.errors.title && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.title}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel>Required Experience</RequiredFieldLabel>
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
                    <RequiredFieldLabel>Ad Visibility</RequiredFieldLabel>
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
                    <RequiredFieldLabel>Ad Duration</RequiredFieldLabel>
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
                    <RequiredFieldLabel>Job Description</RequiredFieldLabel>
                    <textarea
                      name="description"
                      rows={3}
                      value={formik.values.description}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>

                  <label className="md:col-span-2">
                    <RequiredFieldLabel>Key Responsibilities</RequiredFieldLabel>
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
                      placeholder="Type Here"
                    />
                    {formik.touched.keyResponsibilities && formik.errors.keyResponsibilities && (
                      <p className="mt-1 text-xs text-red-600">
                        {String(formik.errors.keyResponsibilities)}
                      </p>
                    )}
                  </label>

                  <label className="md:col-span-2">
                    <RequiredFieldLabel>Minimum Requirements</RequiredFieldLabel>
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
                      placeholder="Type Here"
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
                    <RequiredFieldLabel>Job Region</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.jobRegion}
                      options={JOB_REGION_OPTIONS}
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
                    <span className="text-sm font-medium text-slate-700">Days & Working Hours Range</span>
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
                    <span className="text-sm font-medium text-slate-700">Work Location (Office City)</span>
                    <input
                      name="workLocation"
                      value={formik.values.workLocation}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>

                  <label>
                    <RequiredFieldLabel>Sales Interaction Format</RequiredFieldLabel>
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
                    <RequiredFieldLabel>Employment Scope</RequiredFieldLabel>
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
                    <RequiredFieldLabel>Employment Type</RequiredFieldLabel>
                    <AnimatedSelect
                      value={formik.values.employmentType}
                      options={EMPLOYMENT_TYPE_OPTIONS.map((opt) => ({
                        value: opt.value,
                        label: opt.label,
                      }))}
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
                    <RequiredFieldLabel>Languages Required</RequiredFieldLabel>
                    <AnimatedMultiSelect
                      value={formik.values.languagesRequired}
                      options={LANGUAGE_OPTIONS}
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
                    <span className="text-sm font-medium text-slate-700">Product(s) / Service(s) Sold</span>
                    <input
                      name="productsServicesSold"
                      value={formik.values.productsServicesSold}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>

                  <label>
                    <RequiredFieldLabel>Customer Type(s)</RequiredFieldLabel>
                    <AnimatedMultiSelect
                      value={formik.values.customerTypes}
                      options={CUSTOMER_TYPE_OPTIONS}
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
                    <RequiredFieldLabel>Lead Origin / Lead Type(s)</RequiredFieldLabel>
                    <AnimatedMultiSelect
                      value={formik.values.leadOrigin}
                      options={LEAD_ORIGIN_OPTIONS}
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
                    <span className="text-sm font-medium text-slate-700">Average Tenure of Current Sales Reps</span>
                    <input
                      value={formik.values.averageTenureSalesReps}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="averageTenureSalesReps"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Average Deal Size</span>
                    <input
                      value={formik.values.averageDealSize}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="averageDealSize"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      inputMode="numeric"
                      placeholder="Type Here"
                    />
                  </label>

                  <label>
                    <RequiredFieldLabel>Base Salary</RequiredFieldLabel>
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
                      className={`mt-2 h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.baseSalary && formik.errors.baseSalary
                        ? "border-red-300 bg-red-50"
                        : "border-slate-200 bg-[#F6F8FC]"
                        }`}
                      inputMode="numeric"
                      placeholder="Type Here"
                    />
                    {formik.touched.baseSalary && formik.errors.baseSalary && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.baseSalary}</p>
                    )}
                  </label>

                  <label>
                    <RequiredFieldLabel>Average Total Compensation</RequiredFieldLabel>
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
                      className={`mt-2 h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation
                        ? "border-red-300 bg-red-50"
                        : "border-slate-200 bg-[#F6F8FC]"
                        }`}
                      inputMode="numeric"
                      placeholder="Type Here"
                    />
                    {formik.touched.averageTotalCompensation && formik.errors.averageTotalCompensation && (
                      <p className="mt-1 text-xs text-red-600">{formik.errors.averageTotalCompensation}</p>
                    )}
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Maximum Total Compensation</span>
                    <input
                      value={formik.values.maximumTotalCompensation}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="maximumTotalCompensation"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      inputMode="numeric"
                      placeholder="Type Here"
                    />
                  </label>
                </div>
              </>
            )}

            {editorView === "advanced" && currentStep === 4 && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <span className="text-sm font-medium text-slate-700">Training Program Available</span>
                    <AnimatedSelect
                      value={formik.values.trainingProgramAvailable}
                      options={[
                        ...(!TRAINING_PROGRAM_AVAILABLE_STANDARD.has(formik.values.trainingProgramAvailable) &&
                          hasText(formik.values.trainingProgramAvailable)
                          ? [
                            {
                              value: formik.values.trainingProgramAvailable,
                              label: `Previously saved: ${formik.values.trainingProgramAvailable}`,
                            },
                          ]
                          : []),
                        { value: "Yes", label: "Yes" },
                        { value: "No", label: "No" },
                      ]}
                      formField="trainingProgramAvailable"
                      onChange={async (value) => {
                        formik.setFieldTouched("trainingProgramAvailable", true);
                        await formik.setFieldValue("trainingProgramAvailable", value, true);
                      }}
                      placeholder="Select"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Training Program Duration</span>
                    <input
                      value={formik.values.trainingProgramDuration}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="trainingProgramDuration"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Sales Department Tenure</span>
                    <input
                      value={formik.values.salesDepartmentTenure}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesDepartmentTenure"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Sales Department Size</span>
                    <input
                      value={formik.values.salesDepartmentSize}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesDepartmentSize"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Sales Manager Tenure</span>
                    <input
                      value={formik.values.salesManagerTenure}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesManagerTenure"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Company Tenure</span>
                    <input
                      value={formik.values.companyTenure}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="companyTenure"
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-slate-700">Sales Methodology</span>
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
                    <span className="text-sm font-medium text-slate-700">Coaching Routine & Coach Type</span>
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
                    <span className="text-sm font-medium text-slate-700">KPIs / Measurements</span>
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
                    <span className="text-sm font-medium text-slate-700">Sales Rep Benefits / Perks</span>
                    <textarea
                      rows={3}
                      value={formik.values.salesRepBenefitsPerks}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      name="salesRepBenefitsPerks"
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="Type Here"
                    />
                  </label>
                </div>
              </>
            )}
            <div className="flex items-center justify-between rounded-xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-sm mb-4">
              <p className="font-semibold text-slate-900">
                Mandatory criteria: {completedMandatoryCount}/10
              </p>
              <p className="text-xs text-slate-500">
                Posting can be published only when all mandatory criteria are completed.
              </p>
            </div>
          </form>
        </div>

        <div className="border-t border-slate-200 p-6">
          <div className="mb-4">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">
                {editorView === "regular" ? "Step 1 of 1" : `Step ${currentStep} of 4`}
              </p>
              <p className="text-sm font-medium text-slate-500">
                {editorView === "regular" ? "1 step remaining" : currentStep === 4 ? "1 step remaining" : `${4 - currentStep} steps remaining`}
              </p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div
                className="h-[6px] rounded-full bg-[#12C7B1] transition-[width] duration-200"
                style={{ width: editorView === "regular" ? "100%" : `${(currentStep / 4) * 100}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3">
            {editorView === "regular" ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  Cancel
                </button>
                {(!initialPosting || initialPosting.status === "draft") && (
                  <button
                    type="button"
                    onClick={async () => {
                      setSavingDraft(true);
                      try {
                        const values = formik.values;
                        const baseSalary = Number(values.baseSalary.replace(/,/g, "").trim()) || 0;
                        const averageTotalCompensation = Number(
                          values.averageTotalCompensation.replace(/,/g, "").trim(),
                        ) || 0;
                        const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
                          ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
                          : null;
                        const averageDealSize = hasText(values.averageDealSize)
                          ? Number(values.averageDealSize.replace(/,/g, "").trim())
                          : null;

                        const payload: EmployerJobPostingPayload & { status?: "DRAFT" } = {
                          title: values.title.trim() || "Untitled",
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
                          baseSalary: Math.round(baseSalary),
                          averageTotalCompensation: Math.round(averageTotalCompensation),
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
                        toast.error("Failed to save as draft");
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
                      "Save as Draft"
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const regularFields = ["title", "requiredExperience", "adVisibility", "adDuration", "description", "jobRegion", "salesInteractionFormat", "employmentScope", "employmentType", "languagesRequired", "customerTypes", "leadOrigin", "baseSalary", "averageTotalCompensation"];
                    await formik.setTouched(
                      regularFields.reduce((acc, key) => {
                        acc[key] = true;
                        return acc;
                      }, {} as Record<string, boolean>),
                    );
                    const errors = await formik.validateForm();
                    const hasErrors = regularFields.some((key) => (errors as Record<string, unknown>)[key]);
                    if (hasErrors) {
                      focusFirstInvalidField(regularFields, errors as Record<string, unknown>);
                      return;
                    }

                    const isPublished = initialPosting && (initialPosting.status === "live" || initialPosting.status === "closed" || initialPosting.status === "expired");
                    const isDraft = initialPosting && (initialPosting.status === "draft");
                    const isNewJob = !initialPosting;

                    setPublishing(true);
                    try {
                      const values = formik.values;
                      const baseSalary = Number(values.baseSalary.replace(/,/g, "").trim()) || 0;
                      const averageTotalCompensation = Number(
                        values.averageTotalCompensation.replace(/,/g, "").trim(),
                      ) || 0;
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
                        baseSalary: Math.round(baseSalary),
                        averageTotalCompensation: Math.round(averageTotalCompensation),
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
                          await onPublish(jobId);
                        }
                        onClose();
                      } else if (isNewJob) {
                        const savedJobId = await onSubmit({ ...payload, status: "DRAFT" });
                        jobId = savedJobId;

                        if (!jobId) {
                          toast.error("Failed to create job posting. Please try again.");
                          setPublishing(false);
                          return;
                        }

                        if (onPublish) {
                          await onPublish(jobId);
                        } else {
                          toast.error("Publish handler not available");
                        }
                        onClose();
                      }
                    } catch (error) {
                      toast.error(isPublished ? "Failed to update job posting" : "Failed to publish job posting");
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
                      ? "Update"
                      : "Publish"
                  )}
                </button>
              </>
            ) : currentStep === 1 ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  Cancel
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
                  Next
                </button>
              </>
            ) : currentStep === 2 ? (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  Back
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
                  Next
                </button>
              </>
            ) : currentStep === 3 ? (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
                >
                  Back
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
                  Next
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  Back
                </button>
                {(!initialPosting || initialPosting.status === "draft") && (
                  <button
                    type="button"
                    onClick={async () => {
                      setSavingDraft(true);
                      try {
                        const values = formik.values;
                        const baseSalary = Number(values.baseSalary.replace(/,/g, "").trim()) || 0;
                        const averageTotalCompensation = Number(
                          values.averageTotalCompensation.replace(/,/g, "").trim(),
                        ) || 0;

                        const maximumTotalCompensation = hasText(values.maximumTotalCompensation)
                          ? Number(values.maximumTotalCompensation.replace(/,/g, "").trim())
                          : null;
                        const averageDealSize = hasText(values.averageDealSize)
                          ? Number(values.averageDealSize.replace(/,/g, "").trim())
                          : null;

                        const payload: EmployerJobPostingPayload & { status?: "DRAFT" } = {
                          title: values.title.trim() || "Untitled",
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
                          baseSalary: Math.round(baseSalary),
                          averageTotalCompensation: Math.round(averageTotalCompensation),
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
                        toast.error("Failed to save as draft");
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
                      "Save as Draft"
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
                    const isDraft = initialPosting && (initialPosting.status === "draft");
                    const isNewJob = !initialPosting;

                    setPublishing(true);
                    try {
                      const values = formik.values;
                      const baseSalary = Number(values.baseSalary.replace(/,/g, "").trim()) || 0;
                      const averageTotalCompensation = Number(
                        values.averageTotalCompensation.replace(/,/g, "").trim(),
                      ) || 0;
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
                        baseSalary: Math.round(baseSalary),
                        averageTotalCompensation: Math.round(averageTotalCompensation),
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
                          await onPublish(jobId);
                        }
                        onClose();
                      } else if (isNewJob) {
                        const savedJobId = await onSubmit(payload);
                        jobId = savedJobId;

                        if (!jobId) {
                          toast.error("Failed to create job posting. Please try again.");
                          setPublishing(false);
                          return;
                        }

                        if (onPublish) {
                          await onPublish(jobId);
                        } else {
                          toast.error("Publish handler not available");
                        }
                        onClose();
                      }
                    } catch (error) {
                      toast.error(isPublished ? "Failed to update job posting" : "Failed to publish job posting");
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
                      ? "Update"
                      : "Publish"
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {aiFillModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]" dir="rtl">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F7FF]">
                <Sparkles className="h-5 w-5 text-[#2146f5]" />
              </div>
              <h2 className="text-lg font-semibold">Fill with AI</h2>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Describe the role, company, or requirements. AI will fill the job posting fields.
            </p>
            <textarea
              value={aiFillDescription}
              onChange={(e) => setAiFillDescription(e.target.value)}
              placeholder="e.g. Full-time B2B sales rep in Tel Aviv, 2+ years experience, Hebrew + English, base 15k + commission..."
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
                Cancel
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
                      body: JSON.stringify({ description: aiFillDescription.trim() }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      toast.error(data?.error ?? "Failed to generate");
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
                    toast.success("Job posting fields filled");
                  } catch {
                    toast.error("Failed to generate");
                  } finally {
                    setAiFillLoading(false);
                  }
                }}
                className="flex min-w-[110px] items-center justify-center gap-2 rounded-2xl bg-[#2146f5] px-5 py-2.5 text-sm font-semibold text-white shadow-md cursor-pointer transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-70 enabled:hover:bg-[#1a38c7] enabled:hover:shadow-lg enabled:hover:-translate-y-0.5"
              >
                {aiFillLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Generate"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {
        publishConfirmOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0b102c]/55 p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
              <div className="flex flex-col items-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-blue-500">
                  <Rocket className="h-8 w-8 text-white" />
                </div>
                <h2 className="mt-4 text-center text-lg font-semibold">Are You Sure You Want To Publish The Job Posting?</h2>
                <p className="mt-2 text-center text-sm text-slate-600">
                  Once published, it will be visible to candidates and go live automatically.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPublishConfirmOpen(false);
                  }}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-600 shadow-sm cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 hover:shadow active:scale-[0.98]"
                >
                  Go back to editing
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setPublishing(true);
                    try {
                      const values = formik.values;
                      const baseSalary = Number(values.baseSalary.replace(/,/g, "").trim());
                      const averageTotalCompensation = Number(
                        values.averageTotalCompensation.replace(/,/g, "").trim(),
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
                        baseSalary: Math.round(baseSalary),
                        averageTotalCompensation: Math.round(averageTotalCompensation),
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
                        toast.error("Failed to get job ID. Please try again.");
                        setPublishing(false);
                        setPublishConfirmOpen(false);
                        return;
                      }

                      if (onPublish) {
                        await onPublish(jobId);
                      } else {
                        toast.error("Publish handler not available");
                      }

                      setPublishConfirmOpen(false);
                      onClose();
                    } catch (error) {
                      toast.error("Failed to publish job posting");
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
                    "Yes, publish"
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
