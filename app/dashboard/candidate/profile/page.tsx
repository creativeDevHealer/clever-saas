"use client";

import { useEffect, useMemo, useState } from "react";

import { ProfileSelect } from "@/app/components/ProfileSelect";
import CandidateDashboardShell from "../components/CandidateDashboardShell";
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
  serializeMultiSelect,
} from "@/lib/matching-criteria";

type CriteriaState = {
  agentTypes: string[];
  employmentType: string;
  geographicFocus: string[];
  languages: string[];
  employmentExtent: string;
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
  employmentExtent: "",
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

export default function CandidateProfilePage() {
  const [criteria, setCriteria] = useState(defaultCriteria);
  const [loading, setLoading] = useState(true);
  const [hideCurrentEmployer, setHideCurrentEmployer] = useState(false);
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
  const [historySaving, setHistorySaving] = useState(false);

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
          employmentExtent: candidate.employmentScope ?? "",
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

  const completedCount = useMemo(() => {
    const checks = [
      criteria.agentTypes.length > 0,
      criteria.employmentType.trim().length > 0,
      criteria.geographicFocus.length > 0,
      criteria.languages.length > 0,
      criteria.employmentExtent.trim().length > 0,
      criteria.leadOrigins.length > 0,
      criteria.baseSalary.trim().length > 0,
      criteria.totalSalary.trim().length > 0,
      experienceBracket.trim().length > 0,
      customerTypes.trim().length > 0,
    ];
    return checks.filter(Boolean).length;
  }, [criteria, experienceBracket, customerTypes]);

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

  const toggleMultiValue = (values: string[], value: string) =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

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
    const roleTitle = requireText(historyForm.roleTitle, "Role title");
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

  const submitHistory = async () => {
    if (historySaving) {
      return;
    }

    setHistorySaving(true);
    setHistoryError("");

    const payload = buildHistoryPayload();
    if (!payload) {
      setHistorySaving(false);
      return;
    }

    try {
      const response = await fetch(
        editingHistoryId ? `/api/employment-history/${editingHistoryId}` : "/api/employment-history",
        {
          method: editingHistoryId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data = (await response.json()) as {
        error?: string;
        entry?: HistoryEntry;
        experienceBracket?: string;
        customerTypes?: string;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !data.entry) {
        setHistoryError(data.error ?? "Failed to save employment history.");
        return;
      }

      setHistoryEntries((prev) => {
        if (editingHistoryId) {
          return prev.map((entry) => (entry.id === editingHistoryId ? data.entry! : entry));
        }
        return [data.entry!, ...prev];
      });

      if (data.experienceBracket) {
        setExperienceBracket(data.experienceBracket);
      }
      if (data.customerTypes) {
        setCustomerTypes(data.customerTypes);
      }

      resetHistoryForm();
    } catch {
      setHistoryError("Unexpected network error while saving employment history.");
    } finally {
      setHistorySaving(false);
    }
  };

  const deleteHistoryEntry = async (entryId: string) => {
    if (historySaving) {
      return;
    }

    const confirmed = window.confirm("Delete this employment history entry?");
    if (!confirmed) {
      return;
    }

    setHistorySaving(true);
    setHistoryError("");

    try {
      const response = await fetch(`/api/employment-history/${entryId}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as {
        error?: string;
        experienceBracket?: string;
        customerTypes?: string;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setHistoryError(payload.error ?? "Failed to delete employment history.");
        return;
      }

      setHistoryEntries((prev) => prev.filter((entry) => entry.id !== entryId));
      if (editingHistoryId === entryId) {
        resetHistoryForm();
      }

      if (payload.experienceBracket) {
        setExperienceBracket(payload.experienceBracket);
      }
      if (payload.customerTypes) {
        setCustomerTypes(payload.customerTypes);
      }
    } catch {
      setHistoryError("Unexpected network error while deleting employment history.");
    } finally {
      setHistorySaving(false);
    }
  };

  const saveChanges = async () => {
    if (saving) {
      return;
    }

    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentType: serializeMultiSelect(criteria.agentTypes) || null,
          employmentType: criteria.employmentType || null,
          jobRegion: serializeMultiSelect(criteria.geographicFocus) || null,
          languages: serializeMultiSelect(criteria.languages) || null,
          employmentScope: criteria.employmentExtent || null,
          leadTypes: serializeMultiSelect(criteria.leadOrigins) || null,
          baseSalaryExpectation: parseOptionalNumber(criteria.baseSalary),
          totalSalaryExpectation: parseOptionalNumber(criteria.totalSalary),
          residenceCity: residenceCity || null,
          availability: availability || null,
          experienceBracket: experienceBracket || null,
          customerTypes: customerTypes || null,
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
    } catch {
      setError("Unexpected network error while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <CandidateDashboardShell>
      <div className="space-y-6 px-6 py-6 md:px-8 md:py-8" dir="rtl">
        <div className="text-right">
          <h1 className="text-xl font-semibold text-slate-900">Profile & Criteria</h1>
          <p className="text-sm text-slate-600">
            Update mandatory criteria and profile privacy behavior.
          </p>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Mandatory matching criteria</h2>
            <span className="rounded-full bg-[#E8EEFF] px-3 py-1 text-xs font-semibold text-[#2146f5]">
              Completed {completedCount}/10
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Changes here recalculate job compatibility percentages in real time.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Agent type (select all that apply)
              <div className="mt-2 flex flex-wrap gap-2">
                {SALES_INTERACTION_FORMAT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setCriteria((prev) => ({
                        ...prev,
                        agentTypes: toggleMultiValue(prev.agentTypes, option.value),
                      }))
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${criteria.agentTypes.includes(option.value)
                      ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                      : "border-slate-200 text-slate-600"
                      }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="text-sm font-medium text-slate-700">
              Employment type
              <ProfileSelect
                value={criteria.employmentType}
                options={EMPLOYMENT_TYPE_OPTIONS}
                onChange={(value) =>
                  setCriteria((prev) => ({ ...prev, employmentType: value }))
                }
                placeholder="Select"
                aria-label="Employment type"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Employment extent
              <ProfileSelect
                value={criteria.employmentExtent}
                options={EMPLOYMENT_SCOPE_OPTIONS}
                onChange={(value) =>
                  setCriteria((prev) => ({ ...prev, employmentExtent: value }))
                }
                placeholder="Select"
                aria-label="Employment extent"
              />
            </label>

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Geographic focus (select all that apply)
              <div className="mt-2 flex flex-wrap gap-2">
                {JOB_REGION_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setCriteria((prev) => ({
                        ...prev,
                        geographicFocus: toggleMultiValue(prev.geographicFocus, option.value),
                      }))
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${criteria.geographicFocus.includes(option.value)
                      ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                      : "border-slate-200 text-slate-600"
                      }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Languages (select all that apply)
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGUAGE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setCriteria((prev) => ({
                        ...prev,
                        languages: toggleMultiValue(prev.languages, option.value),
                      }))
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${criteria.languages.includes(option.value)
                      ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                      : "border-slate-200 text-slate-600"
                      }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Lead origin (select all that apply)
              <div className="mt-2 flex flex-wrap gap-2">
                {LEAD_ORIGIN_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setCriteria((prev) => ({
                        ...prev,
                        leadOrigins: toggleMultiValue(prev.leadOrigins, option.value),
                      }))
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${criteria.leadOrigins.includes(option.value)
                      ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                      : "border-slate-200 text-slate-600"
                      }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="text-sm font-medium text-slate-700">
              Base salary minimum (ILS)
              <input
                value={criteria.baseSalary}
                onChange={(event) =>
                  setCriteria((prev) => ({ ...prev, baseSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                placeholder="e.g. 12000"
                inputMode="numeric"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Total compensation minimum (ILS)
              <input
                value={criteria.totalSalary}
                onChange={(event) =>
                  setCriteria((prev) => ({ ...prev, totalSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                placeholder="e.g. 18000"
                inputMode="numeric"
              />
            </label>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Derived criteria</h3>
              <span className="text-xs font-medium text-slate-500">
                Editable; can override values from employment history
              </span>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Experience bracket
                <ProfileSelect
                  value={experienceBracket}
                  options={REQUIRED_EXPERIENCE_OPTIONS}
                  onChange={setExperienceBracket}
                  placeholder="Select"
                  aria-label="Experience bracket"
                  buttonClassName="mt-2 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                />
              </label>
              <div>
                <p className="text-sm font-medium text-slate-700">Customer types</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CUSTOMER_TYPE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        const current = parseMultiSelect(customerTypes);
                        const next = toggleMultiValue(current, option.value);
                        setCustomerTypes(next.length ? serializeMultiSelect(next) : "none_unknown");
                      }}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${parseMultiSelect(customerTypes).includes(option.value)
                        ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                        : "border-slate-200 text-slate-600 hover:bg-white"
                        }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          {loading ? (
            <p className="mt-4 text-xs text-slate-500">Loading saved profile data...</p>
          ) : null}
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
            ) : null}
          </div>

          {historyError ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {historyError}
            </div>
          ) : null}

          <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8FAFF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingHistoryId ? "Edit entry" : "Add new entry"}
              </h3>
              {editingHistoryId ? (
                <button
                  type="button"
                  onClick={resetHistoryForm}
                  className="text-xs font-semibold text-slate-500"
                >
                  Cancel edit
                </button>
              ) : null}
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Role title
                <input
                  value={historyForm.roleTitle}
                  onChange={(event) =>
                    setHistoryForm((prev) => ({ ...prev, roleTitle: event.target.value }))
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Company name
                <input
                  value={historyForm.companyName}
                  onChange={(event) =>
                    setHistoryForm((prev) => ({ ...prev, companyName: event.target.value }))
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
                />
              </label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">
                Company sells
                <input
                  value={historyForm.companySells}
                  onChange={(event) =>
                    setHistoryForm((prev) => ({ ...prev, companySells: event.target.value }))
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Average deal size
                <input
                  value={historyForm.averageDealSize}
                  onChange={(event) =>
                    setHistoryForm((prev) => ({ ...prev, averageDealSize: event.target.value }))
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Sales interaction format
                <ProfileSelect
                  value={historyForm.salesInteractionFormat}
                  options={SALES_INTERACTION_FORMAT_OPTIONS}
                  onChange={(value) =>
                    setHistoryForm((prev) => ({
                      ...prev,
                      salesInteractionFormat: value,
                    }))
                  }
                  placeholder="Select"
                  aria-label="Sales interaction format"
                  buttonClassName="mt-2 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Lead origin
                <ProfileSelect
                  value={historyForm.leadOrigin}
                  options={LEAD_ORIGIN_OPTIONS}
                  onChange={(value) =>
                    setHistoryForm((prev) => ({ ...prev, leadOrigin: value }))
                  }
                  placeholder="Select"
                  aria-label="Lead origin"
                  buttonClassName="mt-2 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                />
              </label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">
                Customer types (select all that apply)
                <div className="mt-2 flex flex-wrap gap-2">
                  {CUSTOMER_TYPE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setHistoryForm((prev) => ({
                          ...prev,
                          customerTypes: toggleMultiValue(prev.customerTypes, option.value),
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${historyForm.customerTypes.includes(option.value)
                        ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                        : "border-slate-200 text-slate-600"
                        }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </label>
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
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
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
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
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
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 disabled:bg-slate-100"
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
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 disabled:bg-slate-100"
                />
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2">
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
                  className="h-4 w-4"
                />
                Currently employed in this role
              </label>
            </div>
            <div className="mt-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={submitHistory}
                disabled={historySaving}
                className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {historySaving
                  ? "Saving..."
                  : editingHistoryId
                    ? "Update entry"
                    : "Add entry"}
              </button>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-slate-900">Saved entries</h3>
            {historyLoading ? (
              <p className="mt-3 text-xs text-slate-500">Loading employment history...</p>
            ) : historyEntries.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No employment history yet.</p>
            ) : (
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
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditHistory(entry)}
                            className="text-xs font-semibold text-[#2146f5]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteHistoryEntry(entry.id)}
                            className="text-xs font-semibold text-red-500"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600">
                          {entry.leadOrigin}
                        </span>
                        <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600">
                          {entry.salesInteractionFormat}
                        </span>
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
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Personal details</h2>
          <p className="mt-1 text-sm text-slate-600">
            Residence city is required and does not affect matching.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              City of residence
              <input
                value={residenceCity}
                onChange={(event) => setResidenceCity(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                placeholder="e.g. Tel Aviv"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Availability to start (optional)
              <input
                value={availability}
                onChange={(event) => setAvailability(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                placeholder="e.g. Immediate"
              />
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Privacy mode</h2>
          <p className="mt-1 text-sm text-slate-600">
            Hide current employer name while keeping role and experience visible.
          </p>
          <label className="mt-4 inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={hideCurrentEmployer}
              onChange={(event) => setHideCurrentEmployer(event.target.checked)}
              className="h-4 w-4"
            />
            Enable current employer anonymity
          </label>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Professional Sales Assessment</h2>
          <p className="mt-1 text-sm text-slate-600">
            Assessment is optional and one-time only in the current product scope.
          </p>
          <div className="mt-4 inline-flex rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
            Completed (locked)
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          {saved ? (
            <span className="text-xs font-medium text-[#0f8f7d]">Saved successfully.</span>
          ) : null}
          <button
            type="button"
            onClick={saveChanges}
            disabled={saving}
            className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
          >
            {saving ? "Saving..." : "Save updates"}
          </button>
        </div>
      </div>
    </CandidateDashboardShell>
  );
}
