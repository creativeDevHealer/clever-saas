"use client";

import { useFormik } from "formik";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import * as Yup from "yup";
import { ArrowDown2, ArrowLeft2, Award, Camera, DocumentText, DocumentUpload, ExportCircle, EyeSlash, MagicStar, Minus, Status, TaskSquare, TickCircle, TickSquare, Trash, Warning2 } from "@/lib/iconsax";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { Autocomplete } from "@/app/components/Autocomplete";
import HelpHint from "@/app/components/HelpHint";
import { MonthYearPicker } from "@/app/components/MonthYearPicker";
import { MultiSelect } from "@/app/components/MultiSelect";
import { ProfileSelect } from "@/app/components/ProfileSelect";
import { EmploymentHistoryTableHead, EmploymentHistoryTableRow } from "@/app/components/EmploymentHistoryTable";
import { CandidateProfileSkeleton } from "@/app/components/ProfilePageSkeleton";
import RequiredAsterisk from "@/app/components/RequiredAsterisk";
import RequiredFieldsHint from "@/app/components/RequiredFieldsHint";
import { PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT } from "@/lib/static-professional-sales-assessment";
import {
  buildEmployerMaskedIdentity,
  maskWithStars,
  redactCurrentEmployerCompanyName,
} from "@/lib/employer-candidate-privacy";
import { getIsraeliCityAutocompleteOptions } from "@/lib/israeli-cities";

// Lazy-loaded so the heavy employer-side profile modal renderer doesn't
// land in the candidate-profile bundle unless they actually open the
// preview. Reused intentionally — it's literally the same component
// employers see, so this preview matches the real thing.
const CandidateProfileModalContent = dynamic(
  () =>
    import("../../employer/components/EmployerCandidateProfileModal").then(
      (mod) => mod.CandidateProfileModalContent,
    ),
  { ssr: false, loading: () => <div className="p-6 text-center text-sm text-slate-500">…</div> },
);
import {
  AVAILABILITY_OPTIONS,
  CANDIDATE_BENEFITS_PERKS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";
import {
  getMissingCandidateMandatoryCore,
  type CandidateMandatoryCoreKey,
} from "@/lib/job-posting";
import {
  MAX_CANDIDATE_EMPLOYMENT_HISTORY,
  sortEmploymentHistoryDescending,
} from "@/lib/employment-history";
import { readCandidateDraft } from "@/lib/onboarding-draft";
import { computeCandidateProfileScore } from "@/lib/profile-score";
import ProfileScoreRing from "../../components/ProfileScoreRing";
import { useSession } from "../../components/SessionProvider";
import { dropCachedJson, peekCachedJson, primeCachedJson } from "../../components/use-cached-json";
import { scrollToProfileTarget } from "../../components/profile-nav";

const ImageCropDialog = dynamic(
  () => import("@/app/components/ImageCropDialog").then((m) => m.ImageCropDialog),
  { ssr: false },
);

const SalesAssessmentScoresBreakdown = dynamic(
  () => import("@/app/components/SalesAssessmentScoresBreakdown"),
  {
    ssr: false,
    loading: () => (
      <div className="mt-3 flex justify-center py-6">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
      </div>
    ),
  },
);

type CriteriaState = {
  agentTypes: string[];
  employmentType: string;
  geographicFocus: string[];
  languages: string[];
  employmentScope: string[];
  leadOrigins: string[]
  baseSalary: string;
  totalSalary: string;
};

type HistoryEntry = {
  id: string;
  startMonth: number;
  startYear: number;
  endMonth: number | null;
  endYear: number | null;
  isCurrent: boolean;
  companyName: string;
  companySells: string;
  averageDealSize: string;
  leadOrigin: string;
  customerTypes: string;
  salesInteractionFormat: string;
  roleTitle: string;
};

type CandidateUploadKind = "resume" | "cover" | "other" | "introVideo";

const defaultCriteria: CriteriaState = {
  agentTypes: [],
  employmentType: "",
  geographicFocus: [],
  languages: [],
  employmentScope: [],
  leadOrigins: [],
  baseSalary: "",
  totalSalary: "",
};

type EmploymentHistoryFormValues = {
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  isCurrent: boolean;
  companyName: string;
  companySells: string;
  averageDealSize: string;
  leadOrigin: string;
  customerTypes: string[];
  salesInteractionFormat: string;
  roleTitle: string;
};

const emptyHistoryForm: EmploymentHistoryFormValues = {
  startMonth: "",
  startYear: "",
  endMonth: "",
  endYear: "",
  isCurrent: false,
  companyName: "",
  companySells: "",
  averageDealSize: "",
  leadOrigin: "",
  customerTypes: [],
  salesInteractionFormat: "",
  roleTitle: "",
};

function buildEmploymentHistoryValidationSchema(t: (key: string) => string) {
  return Yup.object({
    roleTitle: Yup.string().trim().required(t("validationJobTitle")),
    companyName: Yup.string().trim().required(t("validationCompanyName")),
    companySells: Yup.string().trim().required(t("validationCompanySells")),
    averageDealSize: Yup.string().trim().required(t("validationAvgDeal")),
    salesInteractionFormat: Yup.string().test(
      "salesInteractionFormat",
      t("validationSalesFormat"),
      (v) => parseMultiSelect(v ?? "").length > 0,
    ),
    leadOrigin: Yup.string().test(
      "leadOrigin",
      t("validationLeadOrigin"),
      (v) => parseMultiSelect(v ?? "").length > 0,
    ),
    customerTypes: Yup.array()
      .of(Yup.string())
      .min(1, t("validationCustomerTypes")),
    startMonth: Yup.string().test(
      "start-date",
      t("validationStartDate"),
      function (value) {
        const { startYear } = this.parent as EmploymentHistoryFormValues;
        const m = Number.parseInt(value?.trim() ?? "", 10);
        const y = Number.parseInt(startYear?.trim() ?? "", 10);
        const monthOk = Number.isFinite(m) && m >= 1 && m <= 12;
        const yearOk = Number.isFinite(y) && y >= 1900;
        return monthOk && yearOk;
      },
    ),
    startYear: Yup.string(),
    endMonth: Yup.string().when("isCurrent", {
      is: true,
      then: (schema) => schema.notRequired(),
      otherwise: (schema) =>
        schema.test(
          "end-date",
          t("validationEndDate"),
          function (value) {
            const { endYear } = this.parent as EmploymentHistoryFormValues;
            const m = Number.parseInt(value?.trim() ?? "", 10);
            const y = Number.parseInt(endYear?.trim() ?? "", 10);
            const monthOk = Number.isFinite(m) && m >= 1 && m <= 12;
            const yearOk = Number.isFinite(y) && y >= 1900;
            return monthOk && yearOk;
          },
        ),
    }),
    endYear: Yup.string().when("isCurrent", {
      is: true,
      then: (schema) => schema.notRequired(),
      otherwise: (schema) => schema.notRequired(),
    }),
    isCurrent: Yup.boolean().required(),
  });
}

function entryToFormValues(entry: HistoryEntry): EmploymentHistoryFormValues {
  return {
    startMonth: String(entry.startMonth),
    startYear: String(entry.startYear),
    endMonth: entry.endMonth != null ? String(entry.endMonth) : "",
    endYear: entry.endYear != null ? String(entry.endYear) : "",
    isCurrent: entry.isCurrent,
    companyName: entry.companyName,
    companySells: entry.companySells,
    averageDealSize: entry.averageDealSize,
    leadOrigin: entry.leadOrigin,
    customerTypes: parseMultiSelect(entry.customerTypes),
    salesInteractionFormat: entry.salesInteractionFormat,
    roleTitle: entry.roleTitle,
  };
}

function buildHistoryPayloadFromValues(values: EmploymentHistoryFormValues) {
  const startMonth = Number.parseInt(values.startMonth.trim(), 10);
  const startYear = Number.parseInt(values.startYear.trim(), 10);
  let endMonth: number | null = null;
  let endYear: number | null = null;
  if (!values.isCurrent) {
    endMonth = Number.parseInt(values.endMonth.trim(), 10);
    endYear = Number.parseInt(values.endYear.trim(), 10);
  }
  return {
    startMonth,
    startYear,
    endMonth: values.isCurrent ? null : endMonth,
    endYear: values.isCurrent ? null : endYear,
    isCurrent: values.isCurrent,
    companyName: values.companyName.trim(),
    companySells: values.companySells.trim(),
    averageDealSize: values.averageDealSize.trim(),
    leadOrigin: values.leadOrigin.trim(),
    customerTypes: values.customerTypes,
    salesInteractionFormat: values.salesInteractionFormat.trim(),
    roleTitle: values.roleTitle.trim(),
  };
}

const addMonths = (date: Date, months: number) => {
  const result = new Date(date);
  const dayOfMonth = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const maxDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(dayOfMonth, maxDay));
  return result;
};

const getRemainingMonthsDays = (now: Date, target: Date) => {
  if (target <= now) {
    return { months: 0, days: 0 };
  }

  let cursor = new Date(now);
  let months = 0;

  while (true) {
    const next = addMonths(cursor, 1);
    if (next <= target) {
      months += 1;
      cursor = next;
      continue;
    }
    break;
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  const days = Math.max(0, Math.ceil((target.getTime() - cursor.getTime()) / msPerDay));
  return { months, days };
};


/**
 * The required matching fields (the ones that unlock personally-matched
 * jobs), in the order they appear on this page. *Which* fields are required
 * and whether they're filled comes from `getMissingCandidateMandatoryCore`
 * in lib/job-posting.ts — this list only adds UI metadata (label + anchor).
 */
type RequiredFieldLabelKey =
  | "jobRegion"
  | "salesAgentType"
  | "employmentScope"
  | "employmentType"
  | "leadOrigin"
  | "baseSalaryMin"
  | "totalCompMin"
  | "languages";

const REQUIRED_FIELD_UI: { key: CandidateMandatoryCoreKey; labelKey: RequiredFieldLabelKey }[] = [
  { key: "jobRegion", labelKey: "jobRegion" },
  { key: "salesInteractionFormat", labelKey: "salesAgentType" },
  { key: "employmentScope", labelKey: "employmentScope" },
  { key: "employmentType", labelKey: "employmentType" },
  { key: "leadOrigin", labelKey: "leadOrigin" },
  { key: "baseSalary", labelKey: "baseSalaryMin" },
  { key: "averageTotalCompensation", labelKey: "totalCompMin" },
  { key: "languagesRequired", labelKey: "languages" },
];

const requiredFieldAnchorId = (key: CandidateMandatoryCoreKey) => `profile-req-${key}`;

/** Wraps a required field: anchor for the guide + amber outline when missing. */
function RequiredFieldSlot({
  fieldKey,
  highlight,
  hint,
  children,
}: {
  fieldKey: CandidateMandatoryCoreKey;
  highlight: boolean;
  hint: string;
  children: ReactNode;
}) {
  return (
    <div
      id={requiredFieldAnchorId(fieldKey)}
      className={`scroll-mt-40 rounded-xl transition-shadow duration-300 ${
        highlight ? "ring-2 ring-amber-400 ring-offset-4 ring-offset-white" : ""
      }`}
    >
      {children}
      {highlight ? (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-amber-700">
          <Warning2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const fileNameFromUrl = (url: string) => {
  try {
    const pathname = new URL(url).pathname;
    const raw = pathname.split("/").pop() ?? "";
    return decodeURIComponent(raw);
  } catch {
    return "";
  }
};

/** Endpoints whose last response seeds this page on a revisit. */
const PROFILE_URL = "/api/onboarding/candidate";
const HISTORY_URL = "/api/employment-history";

type CandidateProfilePayload = {
  error?: string;
  candidate?: {
    agentType?: string | null;
    employmentType?: string | null;
    jobRegion?: string | null;
    languages?: string | null;
    employmentScope?: string | null;
    leadTypes?: string | null;
    baseSalaryExpectation?: number | null;
    totalSalaryExpectation?: number | null;
    residenceCity?: string | null;
    city?: string | null;
    availability?: string | null;
    customerTypes?: string | null;
    experienceBracket?: string | null;
    profilePictureUrl?: string | null;
    candidateBenefitsPerks?: string | null;
    currentEmployerAnonymous?: boolean | null;
    databaseOptIn?: boolean | null;
    whatsappConsent?: boolean | null;
    onboardingCompleted?: boolean | null;
    assessmentStatus?: "NOT_STARTED" | "PASSED" | null;
    assessmentRetakeAvailableAt?: string | null;
    assessmentScores?: Record<string, number> | null;
    assessmentAverageScore?: number | null;
    assessmentNationalAverages?: Record<string, number> | null;
    passingAveragePercent?: number;
    about?: string | null;
    achievements?: string | null;
    resumeUrl?: string | null;
    coverLetterUrl?: string | null;
    otherFileUrl?: string | null;
    introVideoUrl?: string | null;
    introVideoVisibleBeforeApply?: boolean | null;
  };
  user?: {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
    phone?: string | null;
  };
};

export default function CandidateProfilePage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("candidateProfile");
  const tm = useTranslations("matchingCriteria");
  const tOnb = useTranslations("onboarding");
  const tOnbCommon = useTranslations("onboarding.common");
  const tTip = useTranslations("candidateTooltips");
  const employmentHistoryValidationSchema = useMemo(() => buildEmploymentHistoryValidationSchema(t), [t]);
  const leadOriginOptions = useMemo(
    () =>
      LEAD_ORIGIN_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`leadOrigin.${o.value}` as never),
      })),
    [tm],
  );
  const cityAutocompleteOptions = useMemo(
    () => getIsraeliCityAutocompleteOptions(locale),
    [locale],
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [candidateBenefitsPerks, setCandidateBenefitsPerks] = useState<string[]>([]);
  const [criteria, setCriteria] = useState(defaultCriteria);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [experienceBracket, setExperienceBracket] = useState<string>("no_experience");
  const [customerTypes, setCustomerTypes] = useState<string>("none_unknown");
  const [residenceCity, setResidenceCity] = useState("");
  const [availability, setAvailability] = useState("");
  const [about, setAbout] = useState("");
  const [achievements, setAchievements] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [coverLetterUrl, setCoverLetterUrl] = useState("");
  const [otherFileUrl, setOtherFileUrl] = useState("");
  const [introVideoUrl, setIntroVideoUrl] = useState("");
  // Candidate's choice for when employers can see their intro video.
  // Default false (hidden until the candidate applies) matches the rest
  // of the pre-application identity-mask behaviour.
  const [introVideoVisibleBeforeApply, setIntroVideoVisibleBeforeApply] = useState(false);
  const [uploadingAttachmentKind, setUploadingAttachmentKind] = useState<CandidateUploadKind | null>(null);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [deleteHistoryConfirmId, setDeleteHistoryConfirmId] = useState<string | null>(null);
  const [deleteHistoryConfirmVisible, setDeleteHistoryConfirmVisible] = useState(false);
  const [currentEmployerAnonymous, setCurrentEmployerAnonymous] = useState(false);
  // Paid-database opt-in. Default true — existing candidates stay
  // discoverable; only explicit opt-out hides them from search entirely.
  const [databaseOptIn, setDatabaseOptIn] = useState(true);
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [assessmentStatus, setAssessmentStatus] = useState<"NOT_STARTED" | "PASSED">("NOT_STARTED");
  const [assessmentRetakeAvailableAt, setAssessmentRetakeAvailableAt] = useState<string | null>(null);
  const [assessmentBlueBadgeEarned, setAssessmentBlueBadgeEarned] = useState(false);
  const [assessmentScores, setAssessmentScores] = useState<Record<string, number> | null>(null);
  const [assessmentAverageScore, setAssessmentAverageScore] = useState<number | null>(null);
  const [assessmentNationalAverages, setAssessmentNationalAverages] =
    useState<Record<string, number> | null>(null);
  const [passingAveragePercent, setPassingAveragePercent] = useState(
    PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
  );
  const [assessmentBreakdownOpen, setAssessmentBreakdownOpen] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [profilePictureUrl, setProfilePictureUrl] = useState("");
  const [profileChecklistExpanded, setProfileChecklistExpanded] = useState(true);
  // Once a candidate completes the checklist they can dismiss the
  // floating widget for good. We persist the dismissal in localStorage
  // (scoped to the candidate via assessmentStatus + score so it resets
  // if items become incomplete again) so it doesn't reappear after a
  // refresh. Also used to gate the blue-badge celebration toast.
  const [checklistDismissed, setChecklistDismissed] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const pendingCropNameRef = useRef("");
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const otherInputRef = useRef<HTMLInputElement>(null);
  const introVideoInputRef = useRef<HTMLInputElement>(null);
  const initialHistoryIdsRef = useRef<Set<string>>(new Set());
  const initialSnapshotRef = useRef<string | null>(null);
  const hasSetInitialSnapshotRef = useRef(false);
  // Revisit seeding: the cached responses the form was filled from (JSON),
  // or null when the form was filled from a live response.
  const cacheUserId = useSession()?.user.id ?? null;
  const profileSeedRef = useRef<string | null>(null);
  const historySeedRef = useRef<string | null>(null);
  // Re-baseline the dirty snapshot after a background refresh replaced the
  // seeded values (only ever done while the user hasn't edited anything).
  const resnapshotPendingRef = useRef(false);
  const [resnapshotTick, setResnapshotTick] = useState(0);
  const isDirtyRef = useRef(false);

  const historyFormik = useFormik<EmploymentHistoryFormValues>({
    initialValues: emptyHistoryForm,
    validationSchema: employmentHistoryValidationSchema,
    onSubmit: (values, { resetForm }) => {
      if (
        !editingHistoryId &&
        historyEntries.length >= MAX_CANDIDATE_EMPLOYMENT_HISTORY
      ) {
        toast.error(t("maxEntriesToast", { max: MAX_CANDIDATE_EMPLOYMENT_HISTORY }));
        return;
      }
      const payload = buildHistoryPayloadFromValues(values);
      const entry: HistoryEntry = {
        id: editingHistoryId ?? `temp-${Date.now()}`,
        startMonth: payload.startMonth,
        startYear: payload.startYear,
        endMonth: payload.endMonth,
        endYear: payload.endYear,
        isCurrent: payload.isCurrent,
        companyName: payload.companyName,
        companySells: payload.companySells,
        averageDealSize: payload.averageDealSize,
        leadOrigin: payload.leadOrigin,
        customerTypes: serializeMultiSelect(payload.customerTypes),
        salesInteractionFormat: payload.salesInteractionFormat,
        roleTitle: payload.roleTitle,
      };
      if (editingHistoryId) {
        setHistoryEntries((prev) =>
          sortEmploymentHistoryDescending(
            prev.map((e) => (e.id === editingHistoryId ? entry : e)),
          ),
        );
      } else {
        setHistoryEntries((prev) => sortEmploymentHistoryDescending([entry, ...prev]));
      }
      setHistoryModalVisible(false);
      setEditingHistoryId(null);
      resetForm({ values: { ...emptyHistoryForm } });
    },
  });

  const sortedHistoryEntries = useMemo(
    () => sortEmploymentHistoryDescending(historyEntries),
    [historyEntries],
  );

  const parseOptionalNumber = (value: string) => {
    const normalized = value.replace(/,/g, "").trim();
    if (!normalized) {
      return null;
    }

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      return null;
    }

    return Math.max(0, Math.round(parsed));
  };

  const hasCurrentEmployment = useMemo(
    () => historyEntries.some((e) => e.isCurrent),
    [historyEntries],
  );
  const assessmentNextAvailableAt = useMemo(() => {
    if (!assessmentRetakeAvailableAt) return null;
    const availableDate = new Date(assessmentRetakeAvailableAt);
    if (Number.isNaN(availableDate.getTime())) return null;
    return availableDate;
  }, [assessmentRetakeAvailableAt]);
  const assessmentCooldownActive = useMemo(() => {
    if (!assessmentNextAvailableAt) {
      return false;
    }
    return assessmentNextAvailableAt.getTime() > Date.now();
  }, [assessmentNextAvailableAt]);
  const assessmentRemainingLabel = useMemo(() => {
    if (!assessmentCooldownActive || !assessmentNextAvailableAt) {
      return "";
    }
    const remaining = getRemainingMonthsDays(new Date(), assessmentNextAvailableAt);
    return t("cooldownRemaining", { months: remaining.months, days: remaining.days });
  }, [assessmentCooldownActive, assessmentNextAvailableAt, t]);
  const assessmentStatusBadge = useMemo(() => {
    if (assessmentStatus !== "PASSED") {
      return { label: t("notStarted"), className: "border-slate-200 bg-white text-slate-700" };
    }
    if (assessmentBlueBadgeEarned) {
      return { label: t("blueBadgeEarned"), className: "border-emerald-200 bg-emerald-50 text-emerald-800" };
    }
    return { label: t("completed"), className: "border-amber-200 bg-amber-50 text-amber-900" };
  }, [assessmentStatus, assessmentBlueBadgeEarned, t]);
  // Required matching fields still empty (live, from the unsaved form
  // state). Rules live in lib/job-posting.ts so the dashboard banner, the
  // checklist widget and this page's guide always agree.
  const missingRequiredKeys = useMemo(
    () =>
      getMissingCandidateMandatoryCore({
        jobRegion: serializeMultiSelect(criteria.geographicFocus) || null,
        salesInteractionFormat: serializeMultiSelect(criteria.agentTypes) || null,
        employmentScope: serializeMultiSelect(criteria.employmentScope) || null,
        languagesRequired: serializeMultiSelect(criteria.languages) || null,
        employmentType: criteria.employmentType || null,
        leadOrigin: serializeMultiSelect(criteria.leadOrigins) || null,
        baseSalary: parseOptionalNumber(criteria.baseSalary),
        averageTotalCompensation: parseOptionalNumber(criteria.totalSalary),
      }),
    [criteria],
  );
  const mandatoryEightCriteriaComplete = missingRequiredKeys.length === 0;
  const missingRequiredFields = useMemo(() => {
    const missing = new Set(missingRequiredKeys);
    return REQUIRED_FIELD_UI.filter((field) => missing.has(field.key));
  }, [missingRequiredKeys]);
  // "Missing required fields" guide. Opened from the dashboard banner CTA
  // (`?guide=required`) or the checklist's mandatory-criteria step.
  const [requiredGuideActive, setRequiredGuideActive] = useState(false);
  const isRequiredFieldHighlighted = (key: CandidateMandatoryCoreKey) =>
    requiredGuideActive && missingRequiredKeys.includes(key);
  const candidateChecklistItems = useMemo(
    () => [
      {
        label: t("checklistProfilePhoto"),
        completed: profilePictureUrl.trim().length > 0,
        target: "profile-photo",
        navigate: null as string | null,
      },
      { label: t("checklistMandatory"), completed: mandatoryEightCriteriaComplete, target: "profile-mandatory", navigate: null as string | null },
      {
        label: t("checklistExperience"),
        completed:
          historyEntries.length > 0 ||
          (experienceBracket !== "no_experience" && customerTypes !== "none_unknown"),
        target: "profile-experience",
        navigate: null as string | null,
      },
      {
        label: t("checklistAssessment"),
        completed: assessmentStatus === "PASSED",
        target: "profile-assessment",
        // Assessment lives on its own page — navigate instead of scrolling.
        navigate: "/dashboard/candidate/assessment" as string | null,
      },
      {
        label: t("checklistIntroVideo"),
        completed: introVideoUrl.trim().length > 0,
        target: "profile-intro-video",
        navigate: null as string | null,
      },
    ],
    [
      assessmentStatus,
      customerTypes,
      experienceBracket,
      historyEntries.length,
      introVideoUrl,
      mandatoryEightCriteriaComplete,
      profilePictureUrl,
      t,
    ],
  );
  const candidateChecklistCompletedCount = candidateChecklistItems.filter((item) => item.completed).length;
  const checklistFullyComplete = candidateChecklistCompletedCount === candidateChecklistItems.length;

  // Hydrate checklist-dismissed and blue-badge-toast-shown flags from
  // localStorage once on mount. Both flags are global per browser
  // (we don't have a stable client-side candidate id available before
  // session hydrates), which is fine — the worst case is showing the
  // toast once more on a different device.
  const blueBadgeToastShownRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem("clever:checklistDismissed") === "1") {
        setChecklistDismissed(true);
      }
      if (window.localStorage.getItem("clever:blueBadgeToastShown") === "1") {
        blueBadgeToastShownRef.current = true;
      }
    } catch {
      /* private mode — non-fatal */
    }
  }, []);

  // Fire the blue-badge celebration once the candidate has the badge.
  // Triggered either by completing the assessment OR by dismissing a
  // fully-complete checklist (per the spec: the toast should show in
  // both cases). We use a localStorage flag so it only fires once per
  // browser even if the page re-renders or reloads.
  useEffect(() => {
    if (loading) return;
    if (!assessmentBlueBadgeEarned) return;
    if (blueBadgeToastShownRef.current) return;
    blueBadgeToastShownRef.current = true;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("clever:blueBadgeToastShown", "1");
      } catch {
        /* ignore */
      }
    }
    toast.success(`${t("blueBadgeToastTitle")} ${t("blueBadgeToastBody")}`);
  }, [loading, assessmentBlueBadgeEarned, t]);

  const dismissChecklistPermanently = () => {
    setProfileChecklistExpanded(false);
    setChecklistDismissed(true);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("clever:checklistDismissed", "1");
      } catch {
        /* ignore */
      }
    }
  };

  // Live profile score — recomputed on every edit so the user sees the score
  // move as they fill in fields. Kept in sync with the server-side scorer in
  // lib/profile-score.ts.
  const candidateProfileScore = useMemo(
    () =>
      computeCandidateProfileScore({
        profilePictureUrl,
        firstName,
        lastName,
        phone,
        residenceCity,
        availability,
        jobRegion: serializeMultiSelect(criteria.geographicFocus),
        agentType: serializeMultiSelect(criteria.agentTypes),
        employmentScope: serializeMultiSelect(criteria.employmentScope),
        employmentType: criteria.employmentType,
        leadTypes: serializeMultiSelect(criteria.leadOrigins),
        languages: serializeMultiSelect(criteria.languages),
        baseSalaryExpectation: parseOptionalNumber(criteria.baseSalary),
        totalSalaryExpectation: parseOptionalNumber(criteria.totalSalary),
        about,
        achievements,
        resumeUrl,
        coverLetterUrl,
        otherFileUrl,
        introVideoUrl,
        assessmentStatus,
        historyCount: historyEntries.length,
      }),
    [
      profilePictureUrl,
      firstName,
      lastName,
      phone,
      residenceCity,
      availability,
      criteria,
      about,
      achievements,
      resumeUrl,
      coverLetterUrl,
      otherFileUrl,
      introVideoUrl,
      assessmentStatus,
      historyEntries.length,
    ],
  );

  const getProfileSnapshot = () =>
    JSON.stringify({
      firstName,
      lastName,
      phone,
      profilePictureUrl,
      residenceCity,
      criteria,
      availability,
      candidateBenefitsPerks,
      currentEmployerAnonymous,
      databaseOptIn,
      whatsappConsent,
      about,
      achievements,
      resumeUrl,
      coverLetterUrl,
      otherFileUrl,
      introVideoUrl,
      introVideoVisibleBeforeApply,
      historyEntries: historyEntries.map(({ id, ...rest }) => rest),
    });

  // Checklist is always expanded on mount — no localStorage persistence, so
  // it nudges the user on every page load. They can minimise for the
  // current session only.

  useEffect(() => {
    if (loading || historyLoading) return;
    if (!hasSetInitialSnapshotRef.current) {
      hasSetInitialSnapshotRef.current = true;
      initialSnapshotRef.current = getProfileSnapshot();
    }
  }, [
    loading,
    historyLoading,
    firstName,
    lastName,
    phone,
    profilePictureUrl,
    residenceCity,
    criteria,
    availability,
    candidateBenefitsPerks,
    currentEmployerAnonymous,
    databaseOptIn,
    whatsappConsent,
    about,
    achievements,
    resumeUrl,
    coverLetterUrl,
    otherFileUrl,
    introVideoUrl,
    introVideoVisibleBeforeApply,
    historyEntries,
  ]);

  const isDirty = useMemo(() => {
    if (initialSnapshotRef.current === null) return false;
    return getProfileSnapshot() !== initialSnapshotRef.current;
  }, [
    firstName,
    lastName,
    phone,
    profilePictureUrl,
    residenceCity,
    criteria,
    availability,
    candidateBenefitsPerks,
    currentEmployerAnonymous,
    databaseOptIn,
    whatsappConsent,
    about,
    achievements,
    resumeUrl,
    coverLetterUrl,
    otherFileUrl,
    introVideoUrl,
    introVideoVisibleBeforeApply,
    historyEntries,
  ]);

  useEffect(() => {
    if (!hasCurrentEmployment && currentEmployerAnonymous) {
      setCurrentEmployerAnonymous(false);
    }
  }, [hasCurrentEmployment, currentEmployerAnonymous]);

  useEffect(() => {
    if (saved) {
      initialSnapshotRef.current = getProfileSnapshot();
    }
  }, [
    saved,
    firstName,
    lastName,
    phone,
    profilePictureUrl,
    residenceCity,
    criteria,
    availability,
    candidateBenefitsPerks,
    currentEmployerAnonymous,
    about,
    achievements,
    resumeUrl,
    coverLetterUrl,
    otherFileUrl,
    historyEntries,
  ]);

  // Fills the form from a GET /api/onboarding/candidate payload. Only
  // touches state setters, so it is stable.
  const applyProfilePayload = useCallback((payload: CandidateProfilePayload) => {
    const candidate = payload.candidate;
    if (!candidate) return;
    setCriteria({
      agentTypes: parseMultiSelect(candidate.agentType),
      employmentType: candidate.employmentType ?? "",
      geographicFocus: parseMultiSelect(candidate.jobRegion),
      languages: parseMultiSelect(candidate.languages),
      employmentScope: parseMultiSelect(candidate.employmentScope),
      leadOrigins: parseMultiSelect(candidate.leadTypes),
      baseSalary:
        candidate.baseSalaryExpectation != null
          ? String(candidate.baseSalaryExpectation)
          : "",
      totalSalary:
        candidate.totalSalaryExpectation != null
          ? String(candidate.totalSalaryExpectation)
          : "",
    });
    setCustomerTypes(candidate.customerTypes ?? "none_unknown");
    setExperienceBracket(candidate.experienceBracket ?? "no_experience");
    setResidenceCity(candidate.residenceCity ?? candidate.city ?? "");
    setAvailability(candidate.availability ?? "");
    setProfilePictureUrl(candidate.profilePictureUrl ?? "");
    const benefitsPerks = candidate.candidateBenefitsPerks ?? null;
    setCandidateBenefitsPerks(parseMultiSelect(benefitsPerks));
    setCurrentEmployerAnonymous(Boolean(candidate.currentEmployerAnonymous));
    // Default to opt-in when the field is absent (older rows) so we
    // don't accidentally hide people from search.
    setDatabaseOptIn(candidate.databaseOptIn !== false);
    setWhatsappConsent(candidate.whatsappConsent !== false);
    setOnboardingCompleted(Boolean(candidate.onboardingCompleted));
    setAssessmentStatus(candidate.assessmentScores ? "PASSED" : "NOT_STARTED");
    setAssessmentRetakeAvailableAt(candidate.assessmentRetakeAvailableAt ?? null);
    setAssessmentScores(candidate.assessmentScores ?? null);
    setAssessmentAverageScore(
      typeof candidate.assessmentAverageScore === "number" ? candidate.assessmentAverageScore : null,
    );
    setAssessmentNationalAverages(candidate.assessmentNationalAverages ?? null);
    const avg = typeof candidate.assessmentAverageScore === "number" ? candidate.assessmentAverageScore : null;
    const threshold =
      typeof candidate.passingAveragePercent === "number"
        ? candidate.passingAveragePercent
        : PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT;
    setAssessmentBlueBadgeEarned(avg != null && avg >= threshold);
    const draft = readCandidateDraft();
    setAbout(candidate.about ?? draft?.about ?? "");
    setAchievements(candidate.achievements ?? draft?.achievements ?? "");
    setResumeUrl(candidate.resumeUrl ?? "");
    setCoverLetterUrl(candidate.coverLetterUrl ?? "");
    setOtherFileUrl(candidate.otherFileUrl ?? "");
    setIntroVideoUrl(candidate.introVideoUrl ?? "");
    setIntroVideoVisibleBeforeApply(Boolean(candidate.introVideoVisibleBeforeApply));
    if (typeof candidate.passingAveragePercent === "number") {
      setPassingAveragePercent(candidate.passingAveragePercent);
    }
    const u = payload.user;
    if (u) {
      setFirstName(u.firstName ?? "");
      setLastName(u.lastName ?? "");
      setPhone(u.phone ?? "");
      setEmail(u.email ?? "");
    }
  }, []);

  // Revisit: fill the form from the last responses before the first paint
  // (no skeleton). The load effects below still fetch; their result
  // replaces the seeded values only if it differs AND the user hasn't
  // started editing — a background refresh never overwrites edits.
  useLayoutEffect(() => {
    const cachedProfile = peekCachedJson<CandidateProfilePayload>(cacheUserId, PROFILE_URL);
    const cachedHistory = peekCachedJson<HistoryEntry[]>(cacheUserId, HISTORY_URL);
    if (!cachedProfile?.candidate || !cachedHistory) return;
    profileSeedRef.current = JSON.stringify(cachedProfile);
    historySeedRef.current = JSON.stringify(cachedHistory);
    applyProfilePayload(cachedProfile);
    setHistoryEntries(sortEmploymentHistoryDescending(cachedHistory));
    initialHistoryIdsRef.current = new Set(cachedHistory.map((e) => e.id));
    setLoading(false);
    setHistoryLoading(false);
    // Mount-only: later cache changes must not touch the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  useEffect(() => {
    if (!resnapshotPendingRef.current || loading || historyLoading) return;
    resnapshotPendingRef.current = false;
    initialSnapshotRef.current = getProfileSnapshot();
    // Runs once per background refresh that replaced seeded values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resnapshotTick, loading, historyLoading]);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      if (profileSeedRef.current === null) setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/onboarding/candidate", {
          cache: "no-store",
        });
        const payload = (await response.json()) as CandidateProfilePayload;

        if (!active) {
          return;
        }

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? t("errorLoad"));
          return;
        }

        primeCachedJson(cacheUserId, PROFILE_URL, payload);
        const seeded = profileSeedRef.current;
        if (seeded === null) {
          applyProfilePayload(payload);
        } else if (seeded !== JSON.stringify(payload) && !isDirtyRef.current) {
          profileSeedRef.current = null;
          applyProfilePayload(payload);
          resnapshotPendingRef.current = true;
          setResnapshotTick((n) => n + 1);
        }
      } catch {
        if (!active) {
          return;
        }
        setError(t("errorNetworkLoad"));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      active = false;
    };
  }, [t, cacheUserId, applyProfilePayload]);

  useEffect(() => {
    let active = true;

    const loadHistory = async () => {
      if (historySeedRef.current === null) setHistoryLoading(true);
      setHistoryError("");

      try {
        const response = await fetch("/api/employment-history", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          error?: string;
          entries?: HistoryEntry[];
        };

        if (!active) return;

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.entries) {
          setHistoryError(payload.error ?? t("errorHistoryLoad"));
          return;
        }

        primeCachedJson(cacheUserId, HISTORY_URL, payload.entries);
        const seeded = historySeedRef.current;
        const fresh = seeded === null || seeded !== JSON.stringify(payload.entries);
        if (fresh && (seeded === null || !isDirtyRef.current)) {
          setHistoryEntries(sortEmploymentHistoryDescending(payload.entries));
          initialHistoryIdsRef.current = new Set(payload.entries.map((e) => e.id));
          if (seeded !== null) {
            historySeedRef.current = null;
            resnapshotPendingRef.current = true;
            setResnapshotTick((n) => n + 1);
          }
        }
      } catch {
        if (!active) return;
        setHistoryError(t("errorHistoryNetwork"));
      } finally {
        if (active) setHistoryLoading(false);
      }
    };

    void loadHistory();

    return () => {
      active = false;
    };
  }, [t, cacheUserId]);

  useEffect(() => {
    if (historyModalOpen) {
      const id = requestAnimationFrame(() => setHistoryModalVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setHistoryModalVisible(false);
  }, [historyModalOpen]);

  useEffect(() => {
    if (!historyModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeHistoryModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [historyModalOpen]);

  useEffect(() => {
    if (deleteHistoryConfirmId != null) {
      const id = requestAnimationFrame(() => setDeleteHistoryConfirmVisible(true));
      return () => cancelAnimationFrame(id);
    } else {
      setDeleteHistoryConfirmVisible(false);
    }
  }, [deleteHistoryConfirmId]);

  useEffect(() => {
    if (deleteHistoryConfirmId == null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDeleteHistoryConfirm();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteHistoryConfirmId]);

  // Scroll to the requested checklist section when a hash is present (e.g.
  // a step clicked in the floating profile-progress widget). Runs after
  // content mounts (when `loading` flips false) so the target exists in the
  // DOM; flashes the target and focuses its main control.
  useEffect(() => {
    if (loading) return;
    const scrollToHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (!hash) return;
      scrollToProfileTarget(hash, { focus: true });
    };
    const timer = window.setTimeout(scrollToHash, 50);
    window.addEventListener("hashchange", scrollToHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, [loading]);

  const jumpToRequiredField = (key: CandidateMandatoryCoreKey) => {
    scrollToProfileTarget(requiredFieldAnchorId(key), { block: "center", focus: true });
  };

  const startRequiredGuide = () => {
    setRequiredGuideActive(true);
    const first = missingRequiredFields[0];
    // Let the guide box render first so the scroll lands in the right spot.
    window.setTimeout(() => {
      if (first) jumpToRequiredField(first.key);
      else scrollToProfileTarget("profile-mandatory");
    }, 60);
  };

  // `?guide=required` (dashboard banner "take me to my profile"): open the
  // guide once the form has loaded, jump to the first missing required
  // field, then drop the param so a reload doesn't reopen it.
  const guideFromUrlHandledRef = useRef(false);
  useEffect(() => {
    if (loading || guideFromUrlHandledRef.current) return;
    guideFromUrlHandledRef.current = true;
    const url = new URL(window.location.href);
    if (url.searchParams.get("guide") !== "required") return;
    url.searchParams.delete("guide");
    window.history.replaceState(window.history.state, "", url.toString());
    setRequiredGuideActive(true);
    const first = missingRequiredFields[0];
    // Not cleared on cleanup on purpose: the ref guard makes this a one-shot
    // (StrictMode's re-run would otherwise cancel the scroll).
    window.setTimeout(() => {
      if (first) jumpToRequiredField(first.key);
      else scrollToProfileTarget("profile-mandatory");
    }, 120);
    // Runs once, right after the initial load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // All required fields filled *and saved* → show the success state for a
  // few seconds, then let the guide disappear on its own.
  const requiredGuideSavedComplete =
    requiredGuideActive && missingRequiredFields.length === 0 && !isDirty;
  useEffect(() => {
    if (!requiredGuideSavedComplete) return;
    const timer = window.setTimeout(() => setRequiredGuideActive(false), 8000);
    return () => window.clearTimeout(timer);
  }, [requiredGuideSavedComplete]);

  const deleteHistoryEntry = (id: string) => {
    setHistoryEntries((prev) => prev.filter((e) => e.id !== id));
    if (editingHistoryId === id) {
      setEditingHistoryId(null);
      closeHistoryModal();
    }
  };

  const openDeleteHistoryConfirm = (id: string) => {
    setDeleteHistoryConfirmId(id);
  };

  const closeDeleteHistoryConfirm = () => {
    setDeleteHistoryConfirmVisible(false);
  };

  const handleDeleteHistoryConfirmTransitionEnd = () => {
    if (!deleteHistoryConfirmVisible) setDeleteHistoryConfirmId(null);
  };

  const confirmDeleteHistoryEntry = () => {
    if (!deleteHistoryConfirmId) return;
    deleteHistoryEntry(deleteHistoryConfirmId);
    closeDeleteHistoryConfirm();
  };

  const closeHistoryModal = () => {
    setHistoryModalVisible(false);
    setEditingHistoryId(null);
    historyFormik.resetForm({ values: { ...emptyHistoryForm } });
  };

  const handleHistoryModalTransitionEnd = () => {
    if (!historyModalVisible) setHistoryModalOpen(false);
  };

  const saveChanges = async () => {
    if (saving) {
      return;
    }

    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const initialIds = initialHistoryIdsRef.current;
      const currentRealIds = new Set(
        historyEntries.filter((e) => !e.id.startsWith("temp-")).map((e) => e.id),
      );
      const toDelete = [...initialIds].filter((id) => !currentRealIds.has(id));
      const toCreate = historyEntries.filter((e) => e.id.startsWith("temp-"));
      const toUpdate = historyEntries.filter((e) => !e.id.startsWith("temp-"));

      for (const id of toDelete) {
        const delRes = await fetch(`/api/employment-history/${id}`, {
          method: "DELETE",
        });
        if (!delRes.ok) {
          setError(t("errorRemoveHistory"));
          return;
        }
      }

      for (const entry of toCreate) {
        const body = {
          startMonth: entry.startMonth,
          startYear: entry.startYear,
          endMonth: entry.endMonth,
          endYear: entry.endYear,
          isCurrent: entry.isCurrent,
          companyName: entry.companyName,
          companySells: entry.companySells,
          averageDealSize: entry.averageDealSize,
          leadOrigin: entry.leadOrigin,
          customerTypes: entry.customerTypes,
          salesInteractionFormat: entry.salesInteractionFormat,
          roleTitle: entry.roleTitle,
        };
        const createRes = await fetch("/api/employment-history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!createRes.ok) {
          const createPayload = (await createRes.json()) as { error?: string };
          setError(createPayload.error ?? t("errorAddHistory"));
          return;
        }
      }

      for (const entry of toUpdate) {
        const body = {
          startMonth: entry.startMonth,
          startYear: entry.startYear,
          endMonth: entry.endMonth,
          endYear: entry.endYear,
          isCurrent: entry.isCurrent,
          companyName: entry.companyName,
          companySells: entry.companySells,
          averageDealSize: entry.averageDealSize,
          leadOrigin: entry.leadOrigin,
          customerTypes: entry.customerTypes,
          salesInteractionFormat: entry.salesInteractionFormat,
          roleTitle: entry.roleTitle,
        };
        const patchRes = await fetch(`/api/employment-history/${entry.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!patchRes.ok) {
          const patchPayload = (await patchRes.json()) as { error?: string };
          setError(patchPayload.error ?? t("errorUpdateHistory"));
          return;
        }
      }

      let stillHasCurrent = historyEntries.some((e) => e.isCurrent);

      if (toDelete.length > 0 || toCreate.length > 0 || toUpdate.length > 0) {
        const histRes = await fetch("/api/employment-history", { cache: "no-store" });
        const histPayload = (await histRes.json()) as { entries?: HistoryEntry[] };
        if (histRes.ok && histPayload.entries) {
          setHistoryEntries(sortEmploymentHistoryDescending(histPayload.entries));
          initialHistoryIdsRef.current = new Set(histPayload.entries.map((e) => e.id));
          stillHasCurrent = histPayload.entries.some((e) => e.isCurrent);
        }
      }

      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profilePictureUrl: profilePictureUrl || null,
          firstName: firstName.trim() || null,
          lastName: lastName.trim() || null,
          phone: phone.trim() || null,
          residenceCity: residenceCity || null,
          agentType: serializeMultiSelect(criteria.agentTypes) || null,
          employmentType: criteria.employmentType || null,
          jobRegion: serializeMultiSelect(criteria.geographicFocus) || null,
          languages: serializeMultiSelect(criteria.languages) || null,
          employmentScope: serializeMultiSelect(criteria.employmentScope) || null,
          leadTypes: serializeMultiSelect(criteria.leadOrigins) || null,
          baseSalaryExpectation: parseOptionalNumber(criteria.baseSalary),
          totalSalaryExpectation: parseOptionalNumber(criteria.totalSalary),
          availability: availability || null,
          candidateBenefitsPerks: serializeMultiSelect(candidateBenefitsPerks) || null,
          currentEmployerAnonymous: stillHasCurrent && currentEmployerAnonymous,
          databaseOptIn,
          whatsappConsent,
          about: about.trim() || null,
          achievements: achievements.trim() || null,
          resumeUrl: resumeUrl || null,
          coverLetterUrl: coverLetterUrl || null,
          otherFileUrl: otherFileUrl || null,
          introVideoUrl: introVideoUrl || null,
          introVideoVisibleBeforeApply,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? t("errorSave"));
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
      toast.success(t("toastSaved"));
      // Server-hydrated SessionProvider lives on the candidate layout and
      // doesn't re-fetch on child navigation. Refresh so the dashboard
      // sees the freshly saved mandatory-criteria fields and drops the
      // "complete your profile" prompt/toast.
      router.refresh();
      // The cached GET responses that seed this form on a revisit are now
      // outdated — drop them so the next visit loads fresh.
      dropCachedJson(PROFILE_URL);
      dropCachedJson(HISTORY_URL);
      window.dispatchEvent(new Event("clever-profile-updated"));
    } catch {
      setError(t("errorNetworkSave"));
    } finally {
      setSaving(false);
    }
  };

  const closePhotoCropModal = () => {
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    setCropImageSrc(null);
    setCropModalOpen(false);
    pendingCropNameRef.current = "";
  };

  const handleProfilePictureFileChosen = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("toastFileSize"));
      return;
    }
    pendingCropNameRef.current = file.name;
    setCropImageSrc(URL.createObjectURL(file));
    setCropModalOpen(true);
  };

  const uploadProfilePictureFile = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/uploads/profile-picture", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "DocumentUpload failed");
      }
      const data = (await response.json()) as { url: string };
      setProfilePictureUrl(data.url);
      toast.success(t("toastPhotoOk"));
    } catch {
      toast.error(t("toastUploadFail"));
      throw new Error("upload");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCropConfirmProfilePhoto = async (file: File) => {
    await uploadProfilePictureFile(file);
  };

  const uploadAttachment = async (kind: CandidateUploadKind, file: File) => {
    setUploadingAttachmentKind(kind);
    try {
      const formData = new FormData();
      formData.set("kind", kind);
      formData.set("file", file);
      const response = await fetch("/api/uploads/candidate", { method: "POST", body: formData });
      const payload = (await response.json()) as { error?: string; url?: string };
      if (!response.ok || !payload.url) {
        toast.error(payload.error ?? t("toastUploadFail"));
        return;
      }
      if (kind === "resume") setResumeUrl(payload.url);
      if (kind === "cover") setCoverLetterUrl(payload.url);
      if (kind === "other") setOtherFileUrl(payload.url);
      if (kind === "introVideo") setIntroVideoUrl(payload.url);
    } finally {
      setUploadingAttachmentKind(null);
    }
  };

  const handleAttachmentSelected = (kind: CandidateUploadKind, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    void uploadAttachment(kind, file);
  };

  const openAttachmentPicker = (kind: CandidateUploadKind) => {
    if (kind === "resume") resumeInputRef.current?.click();
    if (kind === "cover") coverInputRef.current?.click();
    if (kind === "other") otherInputRef.current?.click();
    if (kind === "introVideo") introVideoInputRef.current?.click();
  };

  if (loading) {
    return <CandidateProfileSkeleton />;
  }

  return (
    <>
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 md:py-8" dir="rtl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="text-right">
            <h1 className="text-xl font-semibold text-slate-900">{t("pageTitle")}</h1>
            <p className="text-sm text-slate-600">{t("pageSubtitle")}</p>
          </div>
          {/* Preview the profile exactly the way an employer/recruiter
              sees it in the initial anonymous (pre-application) stage —
              gives the candidate confidence about what's exposed before
              they apply. */}
          <button
            type="button"
            onClick={() => setPreviewModalOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#2146f5] bg-white px-4 text-sm font-semibold text-[#2146f5] shadow-sm transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer"
          >
            <DocumentText className="h-4 w-4" aria-hidden />
            {t("profilePreviewCta")}
          </button>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        {requiredGuideActive ? (
          // Assistant-style guide for the required matching fields. Sticky so
          // the remaining list stays visible while the candidate fills them.
          <div className="sticky top-2 z-30" role="status" aria-live="polite">
            {missingRequiredFields.length > 0 ? (
              <div className="max-h-[45vh] overflow-y-auto rounded-2xl border border-amber-200 bg-amber-50/95 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.12)] backdrop-blur max-sm:p-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2146f5] to-[#4f7cff] text-white shadow-sm">
                    <MagicStar className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#2146f5]">{t("requiredGuideAssistantName")}</p>
                    <p className="mt-0.5 text-sm font-medium leading-6 text-slate-800">
                      {t("requiredGuideIntro", { count: missingRequiredFields.length })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRequiredGuideActive(false)}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-amber-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                    aria-label={t("requiredGuideClose")}
                    title={t("requiredGuideClose")}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {missingRequiredFields.map((field) => (
                    <button
                      key={field.key}
                      type="button"
                      onClick={() => jumpToRequiredField(field.key)}
                      className="group inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-900 shadow-sm transition hover:border-[#2146f5]/50 hover:text-[#2146f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                    >
                      {t(field.labelKey)}
                      <ArrowLeft2
                        className="h-3 w-3 shrink-0 transition-transform group-hover:-translate-x-0.5"
                        aria-hidden
                      />
                    </button>
                  ))}
                </div>
                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100" aria-hidden>
                    <div
                      className="h-full rounded-full bg-[#2146f5] transition-[width] duration-500"
                      style={{
                        width: `${Math.round(
                          ((REQUIRED_FIELD_UI.length - missingRequiredFields.length) /
                            REQUIRED_FIELD_UI.length) *
                            100,
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    {t("requiredGuideProgress", {
                      done: REQUIRED_FIELD_UI.length - missingRequiredFields.length,
                      total: REQUIRED_FIELD_UI.length,
                    })}
                    {" · "}
                    {t("requiredGuideTip", { save: t("saveUpdates") })}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.12)] backdrop-blur max-sm:p-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                    <TickCircle className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-emerald-900">
                      {isDirty ? t("requiredGuideAllFilledTitle") : t("requiredGuideDoneTitle")}
                    </p>
                    <p className="mt-0.5 text-sm text-emerald-800">
                      {isDirty ? t("requiredGuideAllFilledBody") : t("requiredGuideDoneBody")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isDirty ? (
                    <button
                      type="button"
                      onClick={saveChanges}
                      disabled={saving}
                      className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1b39c7] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : t("requiredGuideSaveCta")}
                    </button>
                  ) : (
                    <Link
                      href="/dashboard/candidate"
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                    >
                      {t("requiredGuideJobsCta")}
                      <ArrowLeft2 className="h-4 w-4" aria-hidden />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setRequiredGuideActive(false)}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                    aria-label={t("requiredGuideClose")}
                    title={t("requiredGuideClose")}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}

        <section id="profile-personal" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{t("personalInfo")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("personalInfoHint")}</p>
          <div className="mt-4 flex flex-col items-center">
            <div id="profile-photo" className="relative group h-24 w-24 scroll-mt-24 rounded-full">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleProfilePictureFileChosen}
              />
              <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200">
                {uploadingPhoto ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
                  </div>
                ) : profilePictureUrl ? (
                  <img
                    src={profilePictureUrl}
                    alt={t("photoAlt")}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect fill='%23e2e8f0' width='96' height='96'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='12'%3EPhoto%3C/text%3E%3C/svg%3E";
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <span className="text-lg font-medium text-slate-400">{t("photoPlaceholder")}</span>
                  </div>
                )}
                {assessmentStatus === "PASSED" ? (
                  <span
                    className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#2146f5] to-[#4f7cff] shadow-md"
                    title={t("badgeTitle")}
                  >
                    <Award className="h-4 w-4 text-white" aria-hidden />
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                data-profile-focus
                aria-label={t("checklistProfilePhoto")}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="absolute -bottom-1 -left-1 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md transition-all hover:scale-110 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-4 w-4 text-[#2146f5]" />
              </button>
              {profilePictureUrl && !uploadingPhoto && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setProfilePictureUrl("");
                  }}
                  className="absolute top-0 right-0 flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-600 shadow-md transition-all hover:scale-110 hover:bg-slate-300 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">{t("photoFormats")}</p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              {t("firstName")}
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("firstName")}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("lastName")}
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("lastName")}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("phone")}
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                dir="rtl"
                className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 text-right focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("phone")}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("email")}
              <input
                type="email"
                value={email}
                readOnly
                disabled
                className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm text-slate-500 cursor-not-allowed"
                placeholder={t("email")}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                {t("city")}
                <HelpHint hint={tTip("city")} />
              </span>
              <Autocomplete
                value={residenceCity}
                options={cityAutocompleteOptions}
                onChange={setResidenceCity}
                placeholder={t("citySearchPlaceholder")}
                aria-label={t("city")}
                dir={locale === "he" ? "rtl" : "ltr"}
              />
            </label>
          </div>
        </section>

        <section id="profile-assessment" className="scroll-mt-6 overflow-hidden rounded-2xl border border-[#2146f5]/30 bg-gradient-to-br from-[#eef2ff] via-[#f8f9ff] to-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-3">
              <span className="inline-flex items-center rounded-full border border-[#2146f5]/20 bg-white px-3 py-1 text-xs font-semibold text-[#2146f5]">
                {t("exclusiveBadge")}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base font-semibold text-slate-900">{t("assessmentTitle")}</p>
                  <HelpHint hint={tTip("assessment")} />
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${assessmentStatusBadge.className}`}
                  >
                    {assessmentStatusBadge.label}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {t("assessmentIntro")} <br />
                  {t("assessmentBadgeBlue")}
                </p>
              </div>
            </div>
            {!assessmentBlueBadgeEarned ? (
              <button
                type="button"
                disabled={assessmentCooldownActive}
                onClick={() => {
                  if (assessmentCooldownActive) return;
                  router.push("/dashboard/candidate/assessment");
                }}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition ${assessmentCooldownActive
                  ? "cursor-not-allowed bg-slate-400"
                  : "cursor-pointer bg-[#2146f5] hover:bg-[#1b39c7]"
                  }`}
              >
                {t("startAssessment")}
              </button>
            ) : null}
          </div>
          <div className="mt-4">
            <div className="rounded-xl border border-[#2146f5]/20 bg-white/90 px-3 py-2 text-xs font-medium text-slate-700">
              {assessmentCooldownActive
                ? t("cooldownLine", { label: assessmentRemainingLabel })
                : t("availabilityEvery3")}
            </div>
          </div>
          {assessmentScores != null && assessmentAverageScore != null ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setAssessmentBreakdownOpen((open) => !open)}
                aria-expanded={assessmentBreakdownOpen}
                aria-controls="profile-assessment-skill-breakdown"
                id="profile-assessment-skill-breakdown-trigger"
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-right transition-colors duration-300 ease-out hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2146f5]/30 motion-reduce:transition-none ${assessmentBreakdownOpen ? "border-b border-slate-100 bg-slate-50/50" : ""
                  }`}
              >
                <span className="text-sm font-semibold text-slate-900">
                  {assessmentBreakdownOpen ? t("hideBreakdown") : t("viewBreakdown")}
                </span>
                <ArrowDown2
                  className={`h-5 w-5 shrink-0 text-slate-600 transition-transform duration-300 ease-out motion-reduce:transition-none ${assessmentBreakdownOpen ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </button>
              <div
                className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none ${assessmentBreakdownOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <div
                    id="profile-assessment-skill-breakdown"
                    role="region"
                    aria-labelledby="profile-assessment-skill-breakdown-trigger"
                    aria-hidden={!assessmentBreakdownOpen}
                    inert={!assessmentBreakdownOpen ? true : undefined}
                    className="bg-slate-50/30 px-5 pb-5 pt-4 text-right"
                  >
                    {assessmentBreakdownOpen ? (
                      <SalesAssessmentScoresBreakdown
                        variant={assessmentBlueBadgeEarned ? "badge_earned" : "badge_not_earned"}
                        scores={assessmentScores}
                        averageScore={assessmentAverageScore}
                        passingAveragePercent={passingAveragePercent}
                        nationalAverages={assessmentNationalAverages}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        <section id="profile-mandatory" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{t("workSectionTitle")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("workSectionHint")}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <RequiredFieldSlot
              fieldKey="jobRegion"
              highlight={isRequiredFieldHighlighted("jobRegion")}
              hint={t("requiredFieldMissing")}
            >
              <MultiSelect
                label={t("jobRegion")}
                hint={tTip("jobRegion")}
                required
                value={criteria.geographicFocus}
                options={JOB_REGION_OPTIONS}
                onChange={(value) => {
                  if (value.length <= 2) {
                    setCriteria((prev) => ({ ...prev, geographicFocus: value }));
                  } else {
                    toast.error(t("jobRegionMaxToast"));
                  }
                }}
                placeholder={t("jobRegionPlaceholder")}
              />
            </RequiredFieldSlot>
            <RequiredFieldSlot
              fieldKey="salesInteractionFormat"
              highlight={isRequiredFieldHighlighted("salesInteractionFormat")}
              hint={t("requiredFieldMissing")}
            >
              <MultiSelect
                label={t("salesAgentType")}
                hint={tTip("salesAgentType")}
                required
                value={criteria.agentTypes}
                options={SALES_INTERACTION_FORMAT_OPTIONS}
                onChange={(value) => setCriteria((prev) => ({ ...prev, agentTypes: value }))}
                placeholder={t("salesAgentPlaceholder")}
              />
            </RequiredFieldSlot>
            <div>
              <label className="mb-1.5 flex items-center justify-start gap-1.5 text-sm font-medium text-slate-700">
                <span>{t("availability")}</span>
                <HelpHint hint={tTip("availability")} />
              </label>
              <ProfileSelect
                value={availability}
                options={AVAILABILITY_OPTIONS}
                onChange={setAvailability}
                placeholder={t("select")}
                aria-label={t("availability")}
              />
            </div>
            <RequiredFieldSlot
              fieldKey="employmentScope"
              highlight={isRequiredFieldHighlighted("employmentScope")}
              hint={t("requiredFieldMissing")}
            >
              <MultiSelect
                label={t("employmentScope")}
                hint={tTip("employmentScope")}
                required
                value={criteria.employmentScope}
                options={EMPLOYMENT_SCOPE_OPTIONS}
                onChange={(value) => setCriteria((prev) => ({ ...prev, employmentScope: value }))}
                placeholder={t("employmentScopePh")}
              />
            </RequiredFieldSlot>
            <RequiredFieldSlot
              fieldKey="employmentType"
              highlight={isRequiredFieldHighlighted("employmentType")}
              hint={t("requiredFieldMissing")}
            >
              <label className="mb-1.5 flex items-center justify-start gap-1.5 text-sm font-medium text-slate-700">
                <span>
                  {t("employmentType")}
                  <RequiredAsterisk className="ms-0.5 text-rose-500" />
                </span>
                <HelpHint hint={tTip("employmentType")} />
              </label>
              <ProfileSelect
                value={criteria.employmentType}
                options={EMPLOYMENT_TYPE_OPTIONS}
                onChange={(value) =>
                  setCriteria((prev) => ({ ...prev, employmentType: value }))
                }
                placeholder={t("select")}
                aria-label={t("employmentType")}
              />
            </RequiredFieldSlot>
            <RequiredFieldSlot
              fieldKey="leadOrigin"
              highlight={isRequiredFieldHighlighted("leadOrigin")}
              hint={t("requiredFieldMissing")}
            >
              <MultiSelect
                label={t("leadOrigin")}
                hint={tTip("leadOrigin")}
                required
                value={criteria.leadOrigins}
                options={leadOriginOptions}
                onChange={(value) => setCriteria((prev) => ({ ...prev, leadOrigins: value }))}
                placeholder={t("leadOriginPh")}
              />
            </RequiredFieldSlot>
          </div>
        </section>

        <section id="profile-compensation" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{t("compensationSection")}</h2>
          {/* <p className="mt-1 text-sm text-slate-600">{t("compensationHint")}</p> */}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <RequiredFieldSlot
              fieldKey="baseSalary"
              highlight={isRequiredFieldHighlighted("baseSalary")}
              hint={t("requiredFieldMissing")}
            >
              <label className="block text-sm font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <span>
                    {t("baseSalaryMin")}
                    <RequiredAsterisk className="ms-0.5 text-rose-500" />
                  </span>
                  <HelpHint hint={tTip("baseSalaryMin")} />
                </span>
                <input
                  value={criteria.baseSalary}
                  onChange={(event) =>
                    setCriteria((prev) => ({ ...prev, baseSalary: event.target.value }))
                  }
                  className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  placeholder={t("placeholderSalaryExample")}
                  inputMode="numeric"
                />
              </label>
            </RequiredFieldSlot>
            <RequiredFieldSlot
              fieldKey="averageTotalCompensation"
              highlight={isRequiredFieldHighlighted("averageTotalCompensation")}
              hint={t("requiredFieldMissing")}
            >
              <label className="block text-sm font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <span>
                    {t("totalCompMin")}
                    <RequiredAsterisk className="ms-0.5 text-rose-500" />
                  </span>
                  <HelpHint hint={tTip("totalCompMin")} />
                </span>
                <input
                  value={criteria.totalSalary}
                  onChange={(event) =>
                    setCriteria((prev) => ({ ...prev, totalSalary: event.target.value }))
                  }
                  className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  placeholder={t("placeholderSalaryExample")}
                  inputMode="numeric"
                />
              </label>
            </RequiredFieldSlot>
            <RequiredFieldSlot
              fieldKey="languagesRequired"
              highlight={isRequiredFieldHighlighted("languagesRequired")}
              hint={t("requiredFieldMissing")}
            >
              <MultiSelect
                label={t("languages")}
                hint={tTip("languages")}
                required
                value={criteria.languages}
                options={LANGUAGE_OPTIONS}
                onChange={(value) => setCriteria((prev) => ({ ...prev, languages: value }))}
                placeholder={t("languagesPh")}
              />
            </RequiredFieldSlot>
            <MultiSelect
              label={t("benefitsPerks")}
              hint={tTip("benefitsPerks")}
              value={candidateBenefitsPerks}
              options={CANDIDATE_BENEFITS_PERKS_OPTIONS}
              onChange={setCandidateBenefitsPerks}
              placeholder={t("benefitsPerksPh")}
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <input
            ref={resumeInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(event) => handleAttachmentSelected("resume", event)}
          />
          <input
            ref={coverInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(event) => handleAttachmentSelected("cover", event)}
          />
          <input
            ref={otherInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(event) => handleAttachmentSelected("other", event)}
          />
          <input
            ref={introVideoInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/ogg,video/x-msvideo,.mp4,.mov,.webm,.ogv,.avi"
            className="hidden"
            onChange={(event) => handleAttachmentSelected("introVideo", event)}
          />
          <h2 className="text-base font-semibold text-slate-900">{tOnb("candidateStep4.title")}</h2>
          <p className="mt-1 text-sm text-slate-600">{tOnb("candidateStep4.subtitle")}</p>
          <div className="mt-4 grid gap-4">
            <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3">
              <p className="text-xs font-medium text-slate-500">{tOnb("candidateStep4.about")}</p>
              <textarea
                value={about}
                onChange={(event) => setAbout(event.target.value)}
                rows={3}
                className="mt-2 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#2146f5] focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={tOnb("candidateStep4.placeholderAbout")}
              />
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3">
              <p className="text-xs font-medium text-slate-500">{tOnb("candidateStep4.achievements")}</p>
              <textarea
                value={achievements}
                onChange={(event) => setAchievements(event.target.value)}
                rows={3}
                className="mt-2 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#2146f5] focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={tOnb("candidateStep4.placeholderAchievements")}
              />
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3">
              <p className="text-xs font-medium text-slate-500">{tOnb("candidateStep4.uploads")}</p>
              <div className="mt-3 grid gap-2">
                {([
                  { kind: "resume" as const, label: tOnb("candidateStep4.uploadResume"), url: resumeUrl, setUrl: setResumeUrl },
                  { kind: "cover" as const, label: tOnb("candidateStep4.uploadCover"), url: coverLetterUrl, setUrl: setCoverLetterUrl },
                ]).map((item) => (
                  <div key={item.kind} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 text-sm font-medium text-slate-700">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => openAttachmentPicker(item.kind)}
                        disabled={uploadingAttachmentKind === item.kind}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {uploadingAttachmentKind === item.kind ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <DocumentUpload className="h-3.5 w-3.5" />
                        )}
                        {t("uploadFile")}
                      </button>
                    </div>
                    {item.url ? (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-w-0 items-center gap-2 text-sm text-[#2146f5] hover:underline"
                        >
                          <DocumentText className="h-4 w-4 shrink-0" />
                          <span className="truncate">{fileNameFromUrl(item.url) || item.label}</span>
                          <ExportCircle className="h-3.5 w-3.5 shrink-0" />
                        </a>
                        <button
                          type="button"
                          onClick={() => item.setUrl("")}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash className="h-3.5 w-3.5" />
                          {t("removeFile")}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">{t("uploadFileHelp")}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="profile-intro-video" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{t("introVideoTitle")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("introVideoHint")}</p>
          <div className="mt-4">
            {introVideoUrl ? (
              <div className="space-y-3">
                <video
                  key={introVideoUrl}
                  src={introVideoUrl}
                  controls
                  preload="metadata"
                  className="w-full max-h-[360px] rounded-xl border border-slate-200 bg-black"
                  aria-label={t("introVideoPreview")}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAttachmentPicker("introVideo")}
                    disabled={uploadingAttachmentKind === "introVideo"}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    {uploadingAttachmentKind === "introVideo" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <DocumentUpload className="h-3.5 w-3.5" />
                    )}
                    {t("introVideoReplaceCta")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIntroVideoUrl("")}
                    disabled={uploadingAttachmentKind === "introVideo"}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    <Trash className="h-3.5 w-3.5" />
                    {t("introVideoRemoveCta")}
                  </button>
                </div>
                {/* Candidate-controlled pre-application visibility. Off
                    by default — video stays hidden until the candidate
                    applies (matching the rest of the masking flow). */}
                <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-[#F6F8FC] p-3">
                  <input
                    type="checkbox"
                    checked={introVideoVisibleBeforeApply}
                    onChange={(event) => setIntroVideoVisibleBeforeApply(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                  />
                  <span className="text-sm text-slate-700">
                    {t("introVideoVisibleBeforeApply")}
                  </span>
                </label>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAttachmentPicker("introVideo")}
                disabled={uploadingAttachmentKind === "introVideo"}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F6F8FC] px-4 text-sm font-medium text-slate-700 hover:border-[#2146f5]/40 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {uploadingAttachmentKind === "introVideo" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("introVideoUploading")}
                  </>
                ) : (
                  <>
                    <DocumentUpload className="h-4 w-4" />
                    {t("introVideoUploadCta")}
                  </>
                )}
              </button>
            )}
          </div>
        </section>

        <section id="profile-experience" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t("employmentHistoryTitle")}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {t("employmentHistoryHint", { max: MAX_CANDIDATE_EMPLOYMENT_HISTORY })}
              </p>
            </div>
            {historyLoading ? (
              <span className="text-xs font-medium text-slate-500">{t("loadingHistory")}</span>
            ) : (
              <button
                type="button"
                disabled={historyEntries.length >= MAX_CANDIDATE_EMPLOYMENT_HISTORY}
                title={
                  historyEntries.length >= MAX_CANDIDATE_EMPLOYMENT_HISTORY
                    ? t("maxEntriesTitle", { max: MAX_CANDIDATE_EMPLOYMENT_HISTORY })
                    : undefined
                }
                onClick={() => {
                  if (historyEntries.length >= MAX_CANDIDATE_EMPLOYMENT_HISTORY) {
                    toast.error(t("maxEntriesToast", { max: MAX_CANDIDATE_EMPLOYMENT_HISTORY }));
                    return;
                  }
                  setEditingHistoryId(null);
                  historyFormik.resetForm({ values: { ...emptyHistoryForm } });
                  setHistoryModalOpen(true);
                }}
                className="rounded-xl border border-[#2146f5] bg-white px-4 py-2 text-sm font-semibold text-[#2146f5] hover:bg-[#F6F8FC] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("addHistory")}
              </button>
            )}
          </div>
          {historyError ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {historyError}
            </div>
          ) : null}
          {hasCurrentEmployment ? (
            // Privacy reassurance for candidates who are still employed and
            // worried about their current boss seeing the listing. We
            // intentionally style it stronger than a normal checkbox row
            // (brand-blue accent + icon + ring) so it reads as a featured
            // toggle, not a small footnote.
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-[#2146f5]/30 bg-gradient-to-br from-[#eef2ff] via-[#f4f6ff] to-white p-5 shadow-[0_8px_24px_rgba(33,70,245,0.08)] ring-1 ring-[#2146f5]/10">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm" aria-hidden>
                <EyeSlash className="h-5 w-5 text-[#2146f5]" />
              </span>
              <span className="flex flex-1 items-start gap-3">
                <input
                  type="checkbox"
                  checked={currentEmployerAnonymous}
                  onChange={(e) => setCurrentEmployerAnonymous(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                  aria-describedby="current-employer-anonymous-help"
                />
                <span className="text-sm text-slate-700">
                  <span className="block text-base font-semibold text-slate-900">{t("hideEmployer")}</span>
                  <span id="current-employer-anonymous-help" className="mt-1 block text-slate-600">
                    {t("hideEmployerHelp")}
                  </span>
                </span>
              </span>
            </label>
          ) : null}

          {historyModalOpen ? (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="history-modal-title"
            >
              <div
                className={`absolute inset-0 bg-slate-900/50 transition-opacity duration-200 ease-out ${historyModalVisible ? "opacity-100" : "opacity-0"
                  }`}
                onClick={closeHistoryModal}
                onKeyDown={(e) => e.key === "Escape" && closeHistoryModal()}
              />
              <div
                className={`relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl transition-all duration-200 ease-out ${historyModalVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"
                  }`}
                onTransitionEnd={handleHistoryModalTransitionEnd}
              >
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                  <h3 id="history-modal-title" className="text-lg font-semibold text-slate-900">
                    {editingHistoryId ? t("historyModalEdit") : t("historyModalAdd")}
                  </h3>
                  <button
                    type="button"
                    onClick={closeHistoryModal}
                    className="rounded-full p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                    aria-label={t("close")}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <form
                  className="flex min-h-0 flex-1 flex-col"
                  onSubmit={historyFormik.handleSubmit}
                  noValidate
                >
                  <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                    <div className="mb-3 flex justify-end">
                      <RequiredFieldsHint />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-sm font-medium text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          {t("jobTitle")} <RequiredAsterisk />
                          <HelpHint hint={tTip("jobTitle")} />
                        </span>
                        <input
                          {...historyFormik.getFieldProps("roleTitle")}
                          className={`mt-2 h-10 w-full rounded-lg border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${historyFormik.touched.roleTitle && historyFormik.errors.roleTitle
                            ? "border-red-300 bg-red-50"
                            : "border-slate-200 bg-[#F6F8FC]"
                            }`}
                        />
                        {historyFormik.touched.roleTitle && historyFormik.errors.roleTitle ? (
                          <p className="mt-1 text-xs text-red-600">{historyFormik.errors.roleTitle}</p>
                        ) : null}
                      </label>
                      <label className="text-sm font-medium text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          {t("companyName")} <RequiredAsterisk />
                          <HelpHint hint={tTip("companyName")} />
                        </span>
                        <input
                          {...historyFormik.getFieldProps("companyName")}
                          className={`mt-2 h-10 w-full rounded-lg border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${historyFormik.touched.companyName && historyFormik.errors.companyName
                            ? "border-red-300 bg-red-50"
                            : "border-slate-200 bg-[#F6F8FC]"
                            }`}
                        />
                        {historyFormik.touched.companyName && historyFormik.errors.companyName ? (
                          <p className="mt-1 text-xs text-red-600">{historyFormik.errors.companyName}</p>
                        ) : null}
                      </label>
                      <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                        <span className="inline-flex items-center gap-1.5">
                          {t("companySells")} <RequiredAsterisk />
                          <HelpHint hint={tTip("companySells")} />
                        </span>
                        <input
                          {...historyFormik.getFieldProps("companySells")}
                          className={`mt-2 h-10 w-full rounded-lg border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${historyFormik.touched.companySells && historyFormik.errors.companySells
                            ? "border-red-300 bg-red-50"
                            : "border-slate-200 bg-[#F6F8FC]"
                            }`}
                        />
                        {historyFormik.touched.companySells && historyFormik.errors.companySells ? (
                          <p className="mt-1 text-xs text-red-600">{historyFormik.errors.companySells}</p>
                        ) : null}
                      </label>
                      <label className="text-sm font-medium text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          {t("averageDealSize")} <RequiredAsterisk />
                          <HelpHint hint={tTip("averageDealSize")} />
                        </span>
                        <input
                          {...historyFormik.getFieldProps("averageDealSize")}
                          className={`mt-2 h-10 w-full rounded-lg border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${historyFormik.touched.averageDealSize && historyFormik.errors.averageDealSize
                            ? "border-red-300 bg-red-50"
                            : "border-slate-200 bg-[#F6F8FC]"
                            }`}
                        />
                        {historyFormik.touched.averageDealSize && historyFormik.errors.averageDealSize ? (
                          <p className="mt-1 text-xs text-red-600">{historyFormik.errors.averageDealSize}</p>
                        ) : null}
                      </label>
                      <div>
                        <MultiSelect
                          label={t("salesInteractionFormat")}
                          hint={tTip("salesInteractionFormat")}
                          required
                          value={parseMultiSelect(historyFormik.values.salesInteractionFormat)}
                          options={SALES_INTERACTION_FORMAT_OPTIONS}
                          onChange={(value) => {
                            void historyFormik.setFieldValue(
                              "salesInteractionFormat",
                              serializeMultiSelect(value),
                              true,
                            );
                            // Do not re-validate with stale state.values (Formik quirk); setFieldValue already validated with merged values
                            void historyFormik.setFieldTouched("salesInteractionFormat", true, false);
                          }}
                          placeholder={t("selectFormats")}
                          error={
                            !!(historyFormik.touched.salesInteractionFormat &&
                              historyFormik.errors.salesInteractionFormat)
                          }
                        />
                        {historyFormik.touched.salesInteractionFormat &&
                          historyFormik.errors.salesInteractionFormat ? (
                          <p className="mt-1 text-xs text-red-600">
                            {historyFormik.errors.salesInteractionFormat}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <MultiSelect
                          label={t("leadOriginField")}
                          hint={tTip("leadOriginField")}
                          required
                          value={parseMultiSelect(historyFormik.values.leadOrigin)}
                          options={leadOriginOptions}
                          onChange={(value) => {
                            void historyFormik.setFieldValue("leadOrigin", serializeMultiSelect(value), true);
                            void historyFormik.setFieldTouched("leadOrigin", true, false);
                          }}
                          placeholder={t("selectLeadOrigins")}
                          error={!!(historyFormik.touched.leadOrigin && historyFormik.errors.leadOrigin)}
                        />
                        {historyFormik.touched.leadOrigin && historyFormik.errors.leadOrigin ? (
                          <p className="mt-1 text-xs text-red-600">{historyFormik.errors.leadOrigin}</p>
                        ) : null}
                      </div>
                      <div>
                        <MultiSelect
                          label={t("customerTypes")}
                          hint={tTip("customerTypes")}
                          required
                          value={historyFormik.values.customerTypes}
                          options={CUSTOMER_TYPE_OPTIONS}
                          onChange={(value) => {
                            void historyFormik.setFieldValue("customerTypes", value, true);
                            void historyFormik.setFieldTouched("customerTypes", true, false);
                          }}
                          placeholder={t("selectCustomerTypes")}
                          error={
                            !!(historyFormik.touched.customerTypes && historyFormik.errors.customerTypes)
                          }
                        />
                        {historyFormik.touched.customerTypes && historyFormik.errors.customerTypes ? (
                          <p className="mt-1 text-xs text-red-600">{historyFormik.errors.customerTypes}</p>
                        ) : null}
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2 sm:col-span-2">
                        <div>
                          <MonthYearPicker
                            label={t("employmentStart")}
                            hint={tTip("employmentDates")}
                            required
                            monthValue={historyFormik.values.startMonth}
                            yearValue={historyFormik.values.startYear}
                            onChange={(month, year) => {
                              void historyFormik.setValues(
                                {
                                  ...historyFormik.values,
                                  startMonth: month,
                                  startYear: year,
                                },
                                true,
                              );
                              void historyFormik.setFieldTouched("startMonth", true, false);
                              void historyFormik.setFieldTouched("startYear", true, false);
                            }}
                            placeholder={t("selectMonthYear")}
                            aria-label={t("employmentStart")}
                            error={
                              !!(historyFormik.errors.startMonth &&
                                (historyFormik.touched.startMonth || historyFormik.touched.startYear))
                            }
                          />
                          {(historyFormik.touched.startMonth || historyFormik.touched.startYear) &&
                            historyFormik.errors.startMonth ? (
                            <p className="mt-1 text-xs text-red-600">{historyFormik.errors.startMonth}</p>
                          ) : null}
                        </div>
                        <div>
                          <MonthYearPicker
                            label={t("employmentEnd")}
                            hint={tTip("employmentDates")}
                            monthValue={historyFormik.values.endMonth}
                            yearValue={historyFormik.values.endYear}
                            onChange={(month, year) => {
                              void historyFormik.setValues(
                                {
                                  ...historyFormik.values,
                                  endMonth: month,
                                  endYear: year,
                                },
                                true,
                              );
                              void historyFormik.setFieldTouched("endMonth", true, false);
                              void historyFormik.setFieldTouched("endYear", true, false);
                            }}
                            disabled={historyFormik.values.isCurrent}
                            placeholder={
                              historyFormik.values.isCurrent ? t("present") : t("selectMonthYear")
                            }
                            aria-label={t("employmentEnd")}
                            error={
                              !!(
                                !historyFormik.values.isCurrent &&
                                historyFormik.errors.endMonth &&
                                (historyFormik.touched.endMonth || historyFormik.touched.endYear)
                              )
                            }
                          />
                          {!historyFormik.values.isCurrent &&
                            (historyFormik.touched.endMonth || historyFormik.touched.endYear) &&
                            historyFormik.errors.endMonth ? (
                            <p className="mt-1 text-xs text-red-600">{historyFormik.errors.endMonth}</p>
                          ) : null}
                        </div>
                      </div>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 transition-colors hover:border-[#2146f5]/30 hover:bg-[#EEF2FF] focus-within:ring-2 focus-within:ring-[#2146f5]/20 sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={historyFormik.values.isCurrent}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            void historyFormik.setValues(
                              {
                                ...historyFormik.values,
                                isCurrent: checked,
                                ...(checked ? { endMonth: "", endYear: "" } : {}),
                              },
                              true,
                            );
                            void historyFormik.setFieldTouched("isCurrent", true, false);
                          }}
                          className="sr-only"
                        />
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all ${historyFormik.values.isCurrent
                            ? "border-[#2146f5] bg-[#2146f5] text-white"
                            : "border-slate-300 bg-white text-transparent"
                            }`}
                          aria-hidden
                        >
                          <TickSquare className="h-3 w-3 stroke-[2.5]" />
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                          {t("currentlyEmployed")}
                          <HelpHint hint={tTip("currentlyEmployed")} />
                        </span>
                      </label>
                    </div>
                  </div>
                  {/* Popup actions on the LEFT (RTL inline-end), primary leftmost. */}
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-slate-200 px-5 py-4" dir="rtl">
                    <button
                      type="button"
                      onClick={closeHistoryModal}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {t("cancel")}
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a3bda] cursor-pointer"
                    >
                      {editingHistoryId ? t("updateEntry") : t("addEntry")}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : null}

          {deleteHistoryConfirmId != null ? (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-history-confirm-title"
            >
              <div
                className={`absolute inset-0 transition-opacity duration-200 ease-out ${deleteHistoryConfirmVisible ? "opacity-100" : "opacity-0"}`}
                onClick={closeDeleteHistoryConfirm}
                onKeyDown={(e) => e.key === "Escape" && closeDeleteHistoryConfirm()}
              />
              <div
                className={`relative w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] transition-all duration-200 ease-out ${deleteHistoryConfirmVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"}`}
                onTransitionEnd={handleDeleteHistoryConfirmTransitionEnd}
              >
                <div className="flex flex-col items-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-red-400 to-pink-500">
                    <Trash className="h-8 w-8 text-white" />
                  </div>
                  <h2 id="delete-history-confirm-title" className="mt-4 text-center text-lg font-semibold">
                    {t("deleteConfirmTitle")}
                  </h2>
                  <p className="mt-2 text-center text-sm text-slate-600">
                    {t("deleteConfirmBody")}
                  </p>
                </div>
                {/* justify-end in RTL = actions on the LEFT (delete leftmost). */}
                <div className="mt-6 flex items-center justify-end gap-3" dir="rtl">
                  <button
                    type="button"
                    onClick={closeDeleteHistoryConfirm}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteHistoryEntry}
                    className="inline-flex min-w-[90px] min-h-[40px] items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                  >
                    {t("delete")}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-6">
            {sortedHistoryEntries.length === 0 ? (
              <div className="mt-3 rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 text-sm text-slate-600">
                {t("noHistoryYet")}
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white" dir="rtl">
                <table
                  dir="rtl"
                  className="w-max min-w-full border-separate border-spacing-0 text-sm"
                >
                  <EmploymentHistoryTableHead showActions />
                  <tbody>
                    {sortedHistoryEntries.map((entry) => (
                      <EmploymentHistoryTableRow
                        key={entry.id}
                        entry={entry}
                        actions={
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingHistoryId(entry.id);
                                historyFormik.resetForm({ values: entryToFormValues(entry) });
                                setHistoryModalOpen(true);
                              }}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#2146f5] transition-colors hover:bg-[#2146f5]/10"
                              aria-label={t("editEntry")}
                              title={t("editEntry")}
                            >
                              <DocumentText className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteHistoryConfirm(entry.id)}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50"
                              aria-label={t("deleteEntry")}
                              title={t("deleteEntry")}
                            >
                              <Trash className="h-4 w-4" />
                            </button>
                          </div>
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Candidate-wide consents: database opt-in + WhatsApp messaging.
            Lives in its own bordered container rather than under
            "Employment Experience" — they're profile-wide privacy
            toggles, not employment-history fields. */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-[#F6F8FC] p-4">
            <input
              type="checkbox"
              checked={databaseOptIn}
              onChange={(e) => setDatabaseOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
              aria-describedby="candidate-database-opt-in-help"
            />
            <span className="text-sm text-slate-700">
              <span className="font-medium text-slate-900">{t("databaseOptIn")}</span>
              <span id="candidate-database-opt-in-help" className="mt-1 block text-slate-600">
                {t("databaseOptInHelp")}
              </span>
            </span>
          </label>

          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-[#F6F8FC] p-4">
            <input
              type="checkbox"
              checked={whatsappConsent}
              onChange={(e) => setWhatsappConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
              aria-describedby="candidate-whatsapp-consent-help"
            />
            <span className="text-sm text-slate-700">
              <span className="font-medium text-slate-900">{t("whatsappConsent")}</span>
              <span id="candidate-whatsapp-consent-help" className="mt-1 block text-slate-600">
                {t("whatsappConsentHelp")}
              </span>
            </span>
          </label>
        </section>

        <div className="sticky bottom-4 z-30 mt-6 flex flex-wrap items-center justify-start gap-3">
          <button
            type="button"
            onClick={saveChanges}
            disabled={saving || !isDirty}
            className="flex min-w-[140px] h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(33,70,245,0.35)] transition hover:bg-[#1b39c7] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              t("saveUpdates")
            )}
          </button>
          {/* Shortcut back to job search so candidates aren't forced
              through the sidebar to leave the profile. Same blue
              treatment as Save to read as a paired primary action. */}
          <Link
            href="/dashboard/candidate"
            className="flex min-w-[140px] h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(33,70,245,0.35)] transition hover:bg-[#1b39c7]"
          >
            {t("backToJobSearch")}
          </Link>
        </div>
        {checklistDismissed ? null : (
        <div
          className="pointer-events-none fixed bottom-6 left-10 z-40 h-14 w-14 overflow-visible"
          aria-live="polite"
        >
          <div
            className={`absolute bottom-0 left-0 w-[360px] max-w-[calc(100vw-3rem)] origin-bottom-left overflow-hidden rounded-2xl border border-slate-300/80 bg-slate-50 p-5 max-sm:p-4 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${profileChecklistExpanded
              ? "pointer-events-auto z-20 translate-y-0 scale-100 opacity-100"
              : "pointer-events-none z-0 translate-y-2 scale-[0.94] opacity-0"
              }`}
            role="region"
            aria-label="רשימת השלמת פרופיל"
            aria-hidden={!profileChecklistExpanded}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-semibold leading-tight text-slate-900 max-sm:text-[22px]">{t("checklistTitle")}</p>
                <p className="mt-1 text-xs font-medium text-slate-500 max-sm:text-sm">
                  {t("profileScoreHint")}
                </p>
              </div>
              {/* When everything is done, the close button becomes a real
                  X that permanently dismisses the widget (so the floating
                  badge at the bottom also disappears). Otherwise it just
                  collapses the panel back to the bottom icon, same as
                  before. */}
              <button
                type="button"
                onClick={() => {
                  if (checklistFullyComplete) {
                    dismissChecklistPermanently();
                  } else {
                    setProfileChecklistExpanded(false);
                  }
                }}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                aria-expanded="true"
                aria-controls="candidate-profile-checklist-panel"
                title={checklistFullyComplete ? t("checklistDismiss") : "הסתר רשימה"}
              >
                {checklistFullyComplete ? (
                  <X className="h-4 w-4" aria-hidden />
                ) : (
                  <Minus className="h-4 w-4" aria-hidden />
                )}
                <span className="sr-only">
                  {checklistFullyComplete ? t("checklistDismiss") : "הסתר רשימת השלמת פרופיל"}
                </span>
              </button>
            </div>
            <div className="mt-4 flex flex-col items-center gap-1 max-sm:mt-3">
              <ProfileScoreRing
                score={candidateProfileScore}
                label={t("profileScoreLabel")}
                mobileTextBoostPx={2}
              />
              <p className="text-xs font-medium text-slate-500 max-sm:text-sm">{t("profileScoreLabel")}</p>
            </div>
            <div id="candidate-profile-checklist-panel" className="mt-4 space-y-2 max-sm:mt-3 max-sm:space-y-1.5">
              {candidateChecklistItems.map((item, index) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    if (item.navigate) {
                      router.push(item.navigate);
                      return;
                    }
                    // Mandatory criteria → open the required-fields guide and
                    // jump straight to the first missing field.
                    if (item.target === "profile-mandatory" && !item.completed) {
                      startRequiredGuide();
                      return;
                    }
                    scrollToProfileTarget(item.target, { focus: true });
                  }}
                  className={`group flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-right transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 max-sm:py-2 ${item.completed
                    ? "border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80"
                    : "border-slate-200 bg-slate-50/90 hover:border-[#2146f5]/40 hover:bg-white"
                    }`}
                >
                  <p className={`min-w-0 text-sm max-sm:text-base ${item.completed ? "font-semibold text-slate-900" : "text-slate-600 group-hover:text-slate-900"}`}>
                    {index + 1}. {item.label}
                  </p>
                  <span className="flex shrink-0 items-center gap-1">
                    {item.completed ? (
                      <TickCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Status className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#2146f5]" />
                    )}
                    <ArrowLeft2
                      className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-[#2146f5]"
                      aria-hidden
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProfileChecklistExpanded(true)}
            className={`absolute bottom-0 left-0 flex h-14 w-14 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer ${profileChecklistExpanded
              ? "pointer-events-none z-0 scale-90 opacity-0"
              : "pointer-events-auto z-20 scale-100 opacity-100"
              }`}
            aria-expanded="false"
            aria-label="הצג רשימת השלמת פרופיל"
            title="הצג רשימת השלמת פרופיל"
          >
            <TaskSquare className="h-6 w-6" aria-hidden />
            {candidateChecklistCompletedCount < candidateChecklistItems.length ? (
              <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1 text-[10px] font-bold leading-none text-white">
                {candidateChecklistItems.length - candidateChecklistCompletedCount}
              </span>
            ) : null}
          </button>
        </div>
        )}
      </div>

      {previewModalOpen ? (
        // Profile Preview — shows the candidate exactly what an
        // employer / recruiter sees in the pre-application stage:
        // identity masked, intro video hidden, the same renderer the
        // employer-side modal uses. Keeps the two views in lockstep so
        // we don't drift if the employer-side fields change.
        (() => {
          const masked = buildEmployerMaskedIdentity({
            fullName: `${firstName} ${lastName}`.trim() || (firstName || lastName || ""),
            firstName,
            lastName,
          });
          const previewCandidate: Record<string, unknown> = {
            fullName: masked.fullName,
            firstName: masked.firstName,
            lastName: masked.lastName,
            email: email ? maskWithStars(email) : null,
            phone: phone ? maskWithStars(phone) : null,
            agentType: serializeMultiSelect(criteria.agentTypes) || null,
            jobRegion: serializeMultiSelect(criteria.geographicFocus) || null,
            residenceCity: residenceCity || null,
            employmentType: criteria.employmentType || null,
            employmentScope: serializeMultiSelect(criteria.employmentScope) || null,
            languages: serializeMultiSelect(criteria.languages) || null,
            leadTypes: serializeMultiSelect(criteria.leadOrigins) || null,
            availability: availability || null,
            baseSalaryExpectation: parseOptionalNumber(criteria.baseSalary),
            totalSalaryExpectation: parseOptionalNumber(criteria.totalSalary),
            profilePictureUrl: profilePictureUrl || null,
            educationInstitution: null,
            educationProgram: null,
            educationStartYear: null,
            educationEndYear: null,
            employmentHistory: historyEntries.map((entry) => ({
              ...entry,
              companyName: redactCurrentEmployerCompanyName(
                entry.companyName,
                entry.isCurrent,
                currentEmployerAnonymous,
              ),
            })),
            professionalSalesBlueBadge: assessmentBlueBadgeEarned,
            resumeUrl: resumeUrl || null,
            coverLetterUrl: coverLetterUrl || null,
            otherFileUrl: otherFileUrl || null,
            // Identity-revealing media stays hidden in the pre-application
            // employer view, matching what the employer GET endpoint does
            // — unless the candidate opted in via
            // `introVideoVisibleBeforeApply`, in which case the video
            // shows here too so the preview is honest.
            introVideoUrl: introVideoVisibleBeforeApply ? (introVideoUrl || null) : null,
            salesCallRecordingUrl: null,
            about: about || null,
            achievements: achievements || null,
            assessmentStatus,
            assessment: assessmentScores ?? null,
            assessmentNationalAverages: assessmentNationalAverages ?? null,
          };
          return (
            <div
              className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-4"
              role="dialog"
              aria-modal="true"
              dir="rtl"
            >
              <button
                type="button"
                aria-label={t("checklistDismiss")}
                onClick={() => setPreviewModalOpen(false)}
                className="absolute inset-0 cursor-default bg-[#0b102c]/55"
              />
              <div className="relative z-10 flex h-full w-full flex-col bg-white text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-[24px]">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {t("profilePreviewModalTitle")}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPreviewModalOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    aria-label={t("checklistDismiss")}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                  {/* Explains the preview's purpose + the identity-reveal
                      rule and the "hide current employer" caveat. */}
                  <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
                    {t("profilePreviewModalNote")}
                  </p>
                  <CandidateProfileModalContent candidate={previewCandidate} />
                </div>
              </div>
            </div>
          );
        })()
      ) : null}

      {cropModalOpen ? (
        <ImageCropDialog
          open={cropModalOpen}
          imageSrc={cropImageSrc}
          sourceFileName={pendingCropNameRef.current}
          onDismiss={closePhotoCropModal}
          onConfirm={handleCropConfirmProfilePhoto}
          title={tOnbCommon("cropAdjustImage")}
          zoomLabel={tOnbCommon("cropZoom")}
          applyLabel={tOnbCommon("cropApply")}
          cancelLabel={tOnbCommon("cropCancel")}
          uploadingLabel={tOnbCommon("uploading")}
          dir="rtl"
          titleId="candidate-profile-photo-crop-title"
        />
      ) : null}
    </>
  );
}
