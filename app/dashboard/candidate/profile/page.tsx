"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Camera,
  Check,
  CheckCircle2,
  Circle,
  ListChecks,
  Loader2,
  FileEdit,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Autocomplete } from "@/app/components/Autocomplete";
import { MultiSelect } from "@/app/components/MultiSelect";
import { ProfileSelect } from "@/app/components/ProfileSelect";
import { CandidateProfileSkeleton } from "@/app/components/ProfilePageSkeleton";
import CandidateDashboardShell from "../components/CandidateDashboardShell";
import { ISRAELI_CITIES } from "@/lib/israeli-cities";
import {
  AVAILABILITY_OPTIONS,
  CANDIDATE_BENEFITS_PERKS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";
import { isCandidateMandatoryCoreComplete } from "@/lib/job-posting";

type CriteriaState = {
  agentTypes: string[];
  employmentType: string;
  geographicFocus: string[];
  languages: string[];
  employmentScope: string[];
  leadOrigins: string[];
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

const emptyHistoryForm = {
  startMonth: "",
  startYear: "",
  endMonth: "",
  endYear: "",
  isCurrent: false,
  companyName: "",
  companySells: "",
  averageDealSize: "",
  leadOrigin: "",
  customerTypes: [] as string[],
  salesInteractionFormat: "",
  roleTitle: "",
};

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

const PROFILE_CHECKLIST_EXPANDED_KEY = "clever-candidate-profile-checklist-expanded";

export default function CandidateProfilePage() {
  const router = useRouter();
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
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [historyForm, setHistoryForm] = useState({ ...emptyHistoryForm });
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [deleteHistoryConfirmId, setDeleteHistoryConfirmId] = useState<string | null>(null);
  const [deleteHistoryConfirmVisible, setDeleteHistoryConfirmVisible] = useState(false);
  const [currentEmployerAnonymous, setCurrentEmployerAnonymous] = useState(false);
  const [assessmentStatus, setAssessmentStatus] = useState<"NOT_STARTED" | "PASSED" | "FAILED">(
    "NOT_STARTED",
  );
  const [assessmentFailedAt, setAssessmentFailedAt] = useState<string | null>(null);
  const [assessmentRetakeAvailableAt, setAssessmentRetakeAvailableAt] = useState<string | null>(null);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [profilePictureUrl, setProfilePictureUrl] = useState("");
  const [profileChecklistExpanded, setProfileChecklistExpanded] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialHistoryIdsRef = useRef<Set<string>>(new Set());
  const initialSnapshotRef = useRef<string | null>(null);
  const hasSetInitialSnapshotRef = useRef(false);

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
    if (assessmentStatus !== "FAILED") {
      return null;
    }
    if (assessmentRetakeAvailableAt) {
      const availableDate = new Date(assessmentRetakeAvailableAt);
      if (!Number.isNaN(availableDate.getTime())) {
        return availableDate;
      }
    }
    if (assessmentFailedAt) {
      const failedDate = new Date(assessmentFailedAt);
      if (!Number.isNaN(failedDate.getTime())) {
        return addMonths(failedDate, 3);
      }
    }
    return null;
  }, [assessmentStatus, assessmentFailedAt, assessmentRetakeAvailableAt]);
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
    return `${remaining.months} months ${remaining.days} days`;
  }, [assessmentCooldownActive, assessmentNextAvailableAt]);
  const assessmentStatusBadge = useMemo(() => {
    switch (assessmentStatus) {
      case "PASSED":
        return { label: "Passed", className: "border-emerald-200 bg-emerald-50 text-emerald-800" };
      case "FAILED":
        return { label: "Failed", className: "border-rose-200 bg-rose-50 text-rose-800" };
      default:
        return { label: "Not started", className: "border-slate-200 bg-white text-slate-700" };
    }
  }, [assessmentStatus]);
  const mandatoryEightCriteriaComplete = useMemo(
    () =>
      isCandidateMandatoryCoreComplete({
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
  const candidateChecklistItems = useMemo(
    () => [
      { label: "Mandatory 8 criteria", completed: mandatoryEightCriteriaComplete },
      {
        label: "Experiences and customer types",
        completed:
          historyEntries.length > 0 ||
          (experienceBracket !== "no_experience" && customerTypes !== "none_unknown"),
      },
      { label: "Take profile sales assessment", completed: assessmentStatus === "PASSED" },
    ],
    [
      assessmentStatus,
      customerTypes,
      experienceBracket,
      historyEntries.length,
      mandatoryEightCriteriaComplete,
    ],
  );
  const candidateChecklistCompletedCount = candidateChecklistItems.filter((item) => item.completed).length;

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
      historyEntries: historyEntries.map(({ id, ...rest }) => rest),
    });

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PROFILE_CHECKLIST_EXPANDED_KEY);
      if (stored !== null) {
        setProfileChecklistExpanded(stored === "true");
      }
    } catch {
      /* ignore */
    }
  }, []);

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
    historyEntries,
  ]);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/onboarding/candidate", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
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
            onboardingCompleted?: boolean | null;
            assessmentStatus?: "NOT_STARTED" | "PASSED" | "FAILED" | null;
            assessmentFailedAt?: string | null;
            assessmentRetakeAvailableAt?: string | null;
          };
          user?: {
            firstName?: string | null;
            lastName?: string | null;
            email?: string | null;
            phone?: string | null;
          };
        };

        if (!active) {
          return;
        }

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? "Failed to load candidate profile.");
          return;
        }

        const candidate = payload.candidate;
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
        setOnboardingCompleted(Boolean(candidate.onboardingCompleted));
        setAssessmentStatus(candidate.assessmentStatus ?? "NOT_STARTED");
        setAssessmentFailedAt(candidate.assessmentFailedAt ?? null);
        setAssessmentRetakeAvailableAt(candidate.assessmentRetakeAvailableAt ?? null);
        const u = payload.user;
        if (u) {
          setFirstName(u.firstName ?? "");
          setLastName(u.lastName ?? "");
          setPhone(u.phone ?? "");
          setEmail(u.email ?? "");
        }
      } catch {
        if (!active) {
          return;
        }
        setError("Unexpected network error while loading profile.");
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
  }, []);

  useEffect(() => {
    let active = true;

    const loadHistory = async () => {
      setHistoryLoading(true);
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
          setHistoryError(payload.error ?? "Failed to load employment history.");
          return;
        }

        setHistoryEntries(payload.entries);
        initialHistoryIdsRef.current = new Set(payload.entries.map((e) => e.id));
      } catch {
        if (!active) return;
        setHistoryError("Unexpected network error while loading employment history.");
      } finally {
        if (active) setHistoryLoading(false);
      }
    };

    void loadHistory();

    return () => {
      active = false;
    };
  }, []);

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

  const optionLabel = (options: Array<{ value: string; label: string }>, value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

  const experienceLabel = useMemo(
    () => optionLabel(REQUIRED_EXPERIENCE_OPTIONS, experienceBracket),
    [experienceBracket],
  );

  const customerTypeLabels = useMemo(() => {
    const values = parseMultiSelect(customerTypes);
    if (!values.length) {
      return ["None/Unknown"];
    }
    return values.map((value) => optionLabel(CUSTOMER_TYPE_OPTIONS, value));
  }, [customerTypes]);

  const formatHistoryDate = (month: number | null | undefined, year: number | null | undefined) => {
    if (!month || !year) return "";
    return `${String(month).padStart(2, "0")}/${year}`;
  };

  const resetHistoryForm = () => {
    setHistoryForm({ ...emptyHistoryForm });
    setEditingHistoryId(null);
  };

  const startEditHistory = (entry: HistoryEntry) => {
    setEditingHistoryId(entry.id);
    setHistoryForm({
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
    });
  };

  const buildHistoryPayload = () => {
    const parseOptionalInt = (value: string) => {
      const normalized = value.trim();
      if (!normalized) return null;
      const parsed = Number(normalized);
      if (!Number.isFinite(parsed)) return null;
      return Math.trunc(parsed);
    };

    const parseRequiredInt = (value: string, label: string) => {
      const parsed = parseOptionalInt(value);
      if (parsed == null) {
        setHistoryError(`${label} is required.`);
        return null;
      }
      return parsed;
    };

    const requireText = (value: string, label: string) => {
      const trimmed = value.trim();
      if (!trimmed) {
        setHistoryError(`${label} is required.`);
        return null;
      }
      return trimmed;
    };

    const startMonth = parseRequiredInt(historyForm.startMonth, "Start month");
    if (!startMonth || startMonth < 1 || startMonth > 12) {
      setHistoryError("Start month must be between 1 and 12.");
      return null;
    }

    const startYear = parseRequiredInt(historyForm.startYear, "Start year");
    if (!startYear || startYear < 1900) {
      setHistoryError("Start year must be 1900 or later.");
      return null;
    }

    let endMonth: number | null = null;
    let endYear: number | null = null;

    if (!historyForm.isCurrent) {
      endMonth = parseOptionalInt(historyForm.endMonth);
      endYear = parseOptionalInt(historyForm.endYear);

      if ((endMonth && !endYear) || (!endMonth && endYear)) {
        setHistoryError("Provide both end month and end year.");
        return null;
      }

      if (historyForm.endMonth.trim() && endMonth == null) {
        setHistoryError("End month must be between 1 and 12.");
        return null;
      }

      if (historyForm.endYear.trim() && endYear == null) {
        setHistoryError("End year must be a valid number.");
        return null;
      }

      if (endMonth != null && (endMonth < 1 || endMonth > 12)) {
        setHistoryError("End month must be between 1 and 12.");
        return null;
      }

      if (endYear != null && endYear < 1900) {
        setHistoryError("End year must be 1900 or later.");
        return null;
      }
    }

    const companyName = requireText(historyForm.companyName, "Company name");
    if (!companyName) return null;
    const companySells = requireText(historyForm.companySells, "Company sells");
    if (!companySells) return null;
    const averageDealSize = requireText(historyForm.averageDealSize, "Average deal size");
    if (!averageDealSize) return null;
    const leadOrigin = requireText(historyForm.leadOrigin, "Lead origin");
    if (!leadOrigin) return null;
    const salesInteractionFormat = requireText(
      historyForm.salesInteractionFormat,
      "Sales interaction format",
    );
    if (!salesInteractionFormat) return null;
    const roleTitle = requireText(historyForm.roleTitle, "Job Title");
    if (!roleTitle) return null;

    return {
      startMonth,
      startYear,
      endMonth,
      endYear,
      isCurrent: historyForm.isCurrent,
      companyName,
      companySells,
      averageDealSize,
      leadOrigin,
      customerTypes: historyForm.customerTypes,
      salesInteractionFormat,
      roleTitle,
    };
  };

  const submitHistory = () => {
    const payload = buildHistoryPayload();
    if (!payload) return;
    const entry: HistoryEntry = {
      id: editingHistoryId ?? `temp-${Date.now()}`,
      startMonth: payload.startMonth,
      startYear: payload.startYear,
      endMonth: payload.endMonth ?? null,
      endYear: payload.endYear ?? null,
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
        prev.map((e) => (e.id === editingHistoryId ? entry : e)),
      );
    } else {
      setHistoryEntries((prev) => [entry, ...prev]);
    }
    closeHistoryModal();
    setHistoryError("");
  };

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
    resetHistoryForm();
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
          setError("Failed to remove an employment history entry.");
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
          setError(createPayload.error ?? "Failed to add employment history entry.");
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
          setError(patchPayload.error ?? "Failed to update employment history entry.");
          return;
        }
      }

      let stillHasCurrent = historyEntries.some((e) => e.isCurrent);

      if (toDelete.length > 0 || toCreate.length > 0 || toUpdate.length > 0) {
        const histRes = await fetch("/api/employment-history", { cache: "no-store" });
        const histPayload = (await histRes.json()) as { entries?: HistoryEntry[] };
        if (histRes.ok && histPayload.entries) {
          setHistoryEntries(histPayload.entries);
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
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save profile.");
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
      toast.success("Profile updated successfully");
    } catch {
      setError("Unexpected network error while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleProfilePictureUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be less than 5MB");
      return;
    }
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
        throw new Error(data.error ?? "Upload failed");
      }
      const data = (await response.json()) as { url: string };
      setProfilePictureUrl(data.url);
      toast.success("Profile photo uploaded successfully");
    } catch {
      toast.error("Failed to upload profile photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (loading) {
    return (
      <CandidateDashboardShell>
        <CandidateProfileSkeleton />
      </CandidateDashboardShell>
    );
  }

  return (
    <CandidateDashboardShell>
      <div className="space-y-6 px-6 py-6 md:px-8 md:py-8" dir="rtl">
        <div className="text-right">
          <h1 className="text-xl font-semibold text-slate-900">Profile</h1>
          <p className="text-sm text-slate-600">
            Update your photo and profile settings.
          </p>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Personal information</h2>
          <p className="mt-1 text-sm text-slate-600">
            Your photo and contact details. Email cannot be changed here.
          </p>
          <div className="mt-4 flex flex-col items-center">
            <div className="relative group h-24 w-24">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleProfilePictureUpload}
              />
              <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200">
                {uploadingPhoto ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
                  </div>
                ) : profilePictureUrl ? (
                  <img
                    src={profilePictureUrl}
                    alt="Profile"
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect fill='%23e2e8f0' width='96' height='96'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='12'%3EPhoto%3C/text%3E%3C/svg%3E";
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <span className="text-lg font-medium text-slate-400">Photo</span>
                  </div>
                )}
                {assessmentStatus === "PASSED" ? (
                  <span
                    className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#2146f5] to-[#4f7cff] shadow-md"
                    title="Blue Badge — Professional Sales Assessment passed (display only)"
                  >
                    <Award className="h-4 w-4 text-white" aria-hidden />
                  </span>
                ) : null}
              </div>
              <button
                type="button"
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
            <p className="mt-3 text-xs text-slate-500">PNG, JPG, GIF or WEBP (max. 5MB)</p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              First name
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="First name"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Last name
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="Last name"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Phone number
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                dir="rtl"
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 text-right focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="Phone"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Email address
              <input
                type="email"
                value={email}
                readOnly
                disabled
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm text-slate-500 cursor-not-allowed"
                placeholder="Email"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              City of residence
              <Autocomplete
                value={residenceCity}
                options={ISRAELI_CITIES}
                onChange={setResidenceCity}
                placeholder="Type to search city"
                aria-label="City of residence"
                dir="rtl"
              />
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Where and how you want to work</h2>
          <p className="mt-1 text-sm text-slate-600">
            Job region, agent type, availability, employment scope and type, lead origin.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <MultiSelect
              label="Job Region"
              value={criteria.geographicFocus}
              options={JOB_REGION_OPTIONS}
              onChange={(value) => setCriteria((prev) => ({ ...prev, geographicFocus: value }))}
              placeholder="Select regions"
            />
            <MultiSelect
              label="Sales Agent Type"
              value={criteria.agentTypes}
              options={SALES_INTERACTION_FORMAT_OPTIONS}
              onChange={(value) => setCriteria((prev) => ({ ...prev, agentTypes: value }))}
              placeholder="Select agent types"
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Availability to Start Work</label>
              <ProfileSelect
                value={availability}
                options={AVAILABILITY_OPTIONS}
                onChange={setAvailability}
                placeholder="Select"
                aria-label="Availability to start work"
                buttonClassName="mt-2 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
            </div>
            <MultiSelect
              label="Employment Scope"
              value={criteria.employmentScope}
              options={EMPLOYMENT_SCOPE_OPTIONS}
              onChange={(value) => setCriteria((prev) => ({ ...prev, employmentScope: value }))}
              placeholder="Select employment scope"
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Employment Type</label>
              <ProfileSelect
                value={criteria.employmentType}
                options={EMPLOYMENT_TYPE_OPTIONS}
                onChange={(value) =>
                  setCriteria((prev) => ({ ...prev, employmentType: value }))
                }
                placeholder="Select"
                aria-label="Employment type"
                buttonClassName="mt-2 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
            </div>
            <MultiSelect
              label="Lead Origin / Lead Type(s)"
              value={criteria.leadOrigins}
              options={LEAD_ORIGIN_OPTIONS}
              onChange={(value) => setCriteria((prev) => ({ ...prev, leadOrigins: value }))}
              placeholder="Select lead types"
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Compensation and benefits</h2>
          <p className="mt-1 text-sm text-slate-600">
            Salary expectations, languages, and preferred benefits or perks.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Base Salary Expectation (Min)
              <input
                value={criteria.baseSalary}
                onChange={(event) =>
                  setCriteria((prev) => ({ ...prev, baseSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="e.g. 12000"
                inputMode="numeric"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Total Compensation Expectation (Min)
              <input
                value={criteria.totalSalary}
                onChange={(event) =>
                  setCriteria((prev) => ({ ...prev, totalSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="e.g. 18000"
                inputMode="numeric"
              />
            </label>
            <MultiSelect
              label="Languages"
              value={criteria.languages}
              options={LANGUAGE_OPTIONS}
              onChange={(value) => setCriteria((prev) => ({ ...prev, languages: value }))}
              placeholder="Select languages"
            />
            <MultiSelect
              label="Benefits / Perks (Candidate Preferences)"
              value={candidateBenefitsPerks}
              options={CANDIDATE_BENEFITS_PERKS_OPTIONS}
              onChange={setCandidateBenefitsPerks}
              placeholder="Select benefits/perks"
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Employment history</h2>
              <p className="mt-1 text-sm text-slate-600">
                These entries calculate your experience bracket and customer types.
              </p>
            </div>
            {historyLoading ? (
              <span className="text-xs font-medium text-slate-500">Loading history...</span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  resetHistoryForm();
                  setHistoryModalOpen(true);
                }}
                className="rounded-xl border border-[#2146f5] bg-white px-4 py-2 text-sm font-semibold text-[#2146f5] hover:bg-[#F6F8FC] cursor-pointer"
              >
                Add employment history
              </button>
            )}
          </div>
          {historyError ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {historyError}
            </div>
          ) : null}
          {hasCurrentEmployment ? (
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-[#F6F8FC] p-4">
              <input
                type="checkbox"
                checked={currentEmployerAnonymous}
                onChange={(e) => setCurrentEmployerAnonymous(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                aria-describedby="current-employer-anonymous-help"
              />
              <span className="text-sm text-slate-700">
                <span className="font-medium text-slate-900">Hide my current employer from recruiters</span>
                <span id="current-employer-anonymous-help" className="mt-1 block text-slate-600">
                  Recruiters still see your first name, but your last name, phone, and current employer
                  company are shown as asterisks matching the length of each value.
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
                className={`relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl transition-all duration-200 ease-out ${historyModalVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"
                  }`}
                onTransitionEnd={handleHistoryModalTransitionEnd}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id="history-modal-title" className="text-base font-semibold text-slate-900">
                    {editingHistoryId ? "Edit entry" : "Add employment history"}
                  </h3>
                  <button
                    type="button"
                    onClick={closeHistoryModal}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    Job Title
                    <input
                      value={historyForm.roleTitle}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, roleTitle: event.target.value }))
                      }
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Company name
                    <input
                      value={historyForm.companyName}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, companyName: event.target.value }))
                      }
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700 md:col-span-2">
                    Company sells
                    <input
                      value={historyForm.companySells}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, companySells: event.target.value }))
                      }
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Average deal size
                    <input
                      value={historyForm.averageDealSize}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, averageDealSize: event.target.value }))
                      }
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <div>
                    <MultiSelect
                      label="Sales interaction format"
                      value={parseMultiSelect(historyForm.salesInteractionFormat)}
                      options={SALES_INTERACTION_FORMAT_OPTIONS}
                      onChange={(value) =>
                        setHistoryForm((prev) => ({
                          ...prev,
                          salesInteractionFormat: serializeMultiSelect(value),
                        }))
                      }
                      placeholder="Select formats"
                    />
                  </div>
                  <div>
                    <MultiSelect
                      label="Lead origin"
                      value={parseMultiSelect(historyForm.leadOrigin)}
                      options={LEAD_ORIGIN_OPTIONS}
                      onChange={(value) =>
                        setHistoryForm((prev) => ({
                          ...prev,
                          leadOrigin: serializeMultiSelect(value),
                        }))
                      }
                      placeholder="Select lead origins"
                    />
                  </div>
                  <div>
                    <MultiSelect
                      label="Customer types"
                      value={historyForm.customerTypes}
                      options={CUSTOMER_TYPE_OPTIONS}
                      onChange={(value) =>
                        setHistoryForm((prev) => ({ ...prev, customerTypes: value }))
                      }
                      placeholder="Select customer types"
                    />
                  </div>
                  <label className="text-sm font-medium text-slate-700">
                    Start month
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={historyForm.startMonth}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, startMonth: event.target.value }))
                      }
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Start year
                    <input
                      type="number"
                      min={1900}
                      value={historyForm.startYear}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, startYear: event.target.value }))
                      }
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    End month
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={historyForm.endMonth}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, endMonth: event.target.value }))
                      }
                      disabled={historyForm.isCurrent}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 disabled:bg-slate-100"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    End year
                    <input
                      type="number"
                      min={1900}
                      value={historyForm.endYear}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({ ...prev, endYear: event.target.value }))
                      }
                      disabled={historyForm.isCurrent}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 disabled:bg-slate-100"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 transition-colors hover:border-[#2146f5]/30 hover:bg-[#EEF2FF] focus-within:ring-2 focus-within:ring-[#2146f5]/20 md:col-span-2">
                    <input
                      type="checkbox"
                      checked={historyForm.isCurrent}
                      onChange={(event) =>
                        setHistoryForm((prev) => ({
                          ...prev,
                          isCurrent: event.target.checked,
                          endMonth: event.target.checked ? "" : prev.endMonth,
                          endYear: event.target.checked ? "" : prev.endYear,
                        }))
                      }
                      className="sr-only"
                    />
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all ${historyForm.isCurrent
                        ? "border-[#2146f5] bg-[#2146f5] text-white"
                        : "border-slate-300 bg-white text-transparent"
                        }`}
                      aria-hidden
                    >
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </span>
                    <span className="text-sm font-medium text-slate-700">
                      Currently employed in this role
                    </span>
                  </label>
                </div>
                <div className="mt-4 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeHistoryModal}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={submitHistory}
                    className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a3bda] cursor-pointer"
                  >
                    {editingHistoryId ? "Update entry" : "Add entry"}
                  </button>
                </div>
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
                    <Trash2 className="h-8 w-8 text-white" />
                  </div>
                  <h2 id="delete-history-confirm-title" className="mt-4 text-center text-lg font-semibold">
                    Are You Sure You Want To Delete This Employment History Entry?
                  </h2>
                  <p className="mt-2 text-center text-sm text-slate-600">
                    This action cannot be undone.
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={closeDeleteHistoryConfirm}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteHistoryEntry}
                    className="inline-flex min-w-[90px] min-h-[40px] items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-6">
            <div className="mt-3 space-y-3">
              {historyEntries.map((entry) => {
                const entryCustomerTypes = parseMultiSelect(entry.customerTypes);
                const entryLabels = entryCustomerTypes.length
                  ? entryCustomerTypes.map((value) => optionLabel(CUSTOMER_TYPE_OPTIONS, value))
                  : ["None/Unknown"];
                const rangeEnd = entry.isCurrent
                  ? "Present"
                  : formatHistoryDate(entry.endMonth, entry.endYear) || "Present";
                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{entry.roleTitle}</p>
                        <p className="text-xs text-slate-500">{entry.companyName}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatHistoryDate(entry.startMonth, entry.startYear)} — {rangeEnd}
                        </p>
                      </div>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            startEditHistory(entry);
                            setHistoryModalOpen(true);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2146f5] transition-colors hover:bg-[#2146f5]/10 cursor-pointer"
                          aria-label="Edit entry"
                          title="Edit entry"
                        >
                          <FileEdit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeleteHistoryConfirm(entry.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 cursor-pointer"
                          aria-label="Delete entry"
                          title="Delete entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {parseMultiSelect(entry.leadOrigin).map((value) => (
                        <span
                          key={`${entry.id}-lead-${value}`}
                          className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600"
                        >
                          {optionLabel(LEAD_ORIGIN_OPTIONS, value)}
                        </span>
                      ))}
                      {parseMultiSelect(entry.salesInteractionFormat).map((value) => (
                        <span
                          key={`${entry.id}-format-${value}`}
                          className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600"
                        >
                          {optionLabel(SALES_INTERACTION_FORMAT_OPTIONS, value)}
                        </span>
                      ))}
                      <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600">
                        {entry.averageDealSize}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">
                      Sells: {entry.companySells}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {entryLabels.map((label) => (
                        <span
                          key={`${entry.id}-${label}`}
                          className="rounded-full bg-[#F6F8FC] px-3 py-1 text-xs font-semibold text-slate-700"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mt-4 overflow-hidden rounded-2xl border border-[#2146f5]/30 bg-gradient-to-br from-[#eef2ff] via-[#f8f9ff] to-white p-5 shadow-[0_10px_30px_rgba(33,70,245,0.08)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-3">
              <span className="inline-flex items-center rounded-full border border-[#2146f5]/20 bg-white px-3 py-1 text-xs font-semibold text-[#2146f5]">
                Candidate exclusive
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base font-semibold text-slate-900">Professional Sales Assessment</p>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${assessmentStatusBadge.className}`}
                  >
                    {assessmentStatusBadge.label}
                  </span>
                </div>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">
                  Take this assessment from your profile to verify your sales capability. <br />
                  Passing the assessment unlocks the Blue Badge on your candidate profile.
                </p>
              </div>
            </div>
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
              {assessmentStatus === "PASSED" ? "View assessment" : "Start assessment"}
            </button>
          </div>
          <div className="mt-4">
            <div className="rounded-xl border border-[#2146f5]/20 bg-white/90 px-3 py-2 text-xs font-medium text-slate-700">
              {assessmentCooldownActive
                ? `Available again in: ${assessmentRemainingLabel}`
                : "Availability: Once every 3 months"}
            </div>
          </div>
        </section>

        <div className="flex items-center justify-start gap-3">
          <button
            type="button"
            onClick={saveChanges}
            disabled={saving || !isDirty}
            className="flex min-w-[120px] h-[38px] items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              "Save updates"
            )}
          </button>
        </div>
        <div
          className="pointer-events-none fixed bottom-6 left-10 z-40 h-14 w-14 overflow-visible"
          aria-live="polite"
        >
          <div
            className={`absolute bottom-0 left-0 w-[360px] max-w-[calc(100vw-3rem)] origin-bottom-left overflow-hidden rounded-2xl border border-slate-300/80 bg-slate-50 p-5 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${profileChecklistExpanded
              ? "pointer-events-auto z-20 translate-y-0 scale-100 opacity-100"
              : "pointer-events-none z-0 translate-y-2 scale-[0.94] opacity-0"
              }`}
            role="region"
            aria-label="רשימת השלמת פרופיל"
            aria-hidden={!profileChecklistExpanded}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-semibold leading-tight text-slate-900">Complete your profile checklist</p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {candidateChecklistCompletedCount}/{candidateChecklistItems.length} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileChecklistExpanded(false);
                  try {
                    localStorage.setItem(PROFILE_CHECKLIST_EXPANDED_KEY, "false");
                  } catch {
                  }
                }}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                aria-expanded="true"
                aria-controls="candidate-profile-checklist-panel"
                title="הסתר רשימה"
              >
                <X className="h-4 w-4" aria-hidden />
                <span className="sr-only">הסתר רשימת השלמת פרופיל</span>
              </button>
            </div>
            <div id="candidate-profile-checklist-panel" className="mt-4 space-y-2">
              {candidateChecklistItems.map((item, index) => (
                <div
                  key={item.label}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 transition-colors ${item.completed
                    ? "border-emerald-200 bg-emerald-50/80"
                    : "border-slate-200 bg-slate-50/90"
                    }`}
                >
                  <p className={`text-sm ${item.completed ? "font-semibold text-slate-900" : "text-slate-600"}`}>
                    {index + 1}. {item.label}
                  </p>
                  {item.completed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setProfileChecklistExpanded(true);
              try {
                localStorage.setItem(PROFILE_CHECKLIST_EXPANDED_KEY, "true");
              } catch {
              }
            }}
            className={`absolute bottom-0 left-0 flex h-14 w-14 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer ${profileChecklistExpanded
              ? "pointer-events-none z-0 scale-90 opacity-0"
              : "pointer-events-auto z-20 scale-100 opacity-100"
              }`}
            aria-expanded="false"
            aria-label="הצג רשימת השלמת פרופיל"
            title="הצג רשימת השלמת פרופיל"
          >
            <ListChecks className="h-6 w-6" aria-hidden />
            {candidateChecklistCompletedCount < candidateChecklistItems.length ? (
              <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1 text-[10px] font-bold leading-none text-white">
                {candidateChecklistItems.length - candidateChecklistCompletedCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>
    </CandidateDashboardShell>
  );
}
