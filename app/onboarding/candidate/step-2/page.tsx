"use client";

import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useRouter } from "next/navigation";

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

export default function CandidateOnboardingStepTwoPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [agentTypes, setAgentTypes] = useState<string[]>([]);
  const [employmentType, setEmploymentType] = useState("");
  const [geographicFocus, setGeographicFocus] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [employmentExtent, setEmploymentExtent] = useState("");
  const [leadOrigins, setLeadOrigins] = useState<string[]>([]);
  const [baseSalary, setBaseSalary] = useState("");
  const [totalSalary, setTotalSalary] = useState("");
  const [residenceCity, setResidenceCity] = useState("");
  const [availability, setAvailability] = useState("");
  const [experienceBracket, setExperienceBracket] = useState("no_experience");
  const [customerTypes, setCustomerTypes] = useState("none_unknown");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [candidateExpectations, setCandidateExpectations] = useState("");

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
            geographicFocus?: string | null;
            languages?: string | null;
            employmentExtent?: string | null;
            leadTypes?: string | null;
            baseSalaryExpectation?: number | null;
            totalSalaryExpectation?: number | null;
            residenceCity?: string | null;
            city?: string | null;
            availability?: string | null;
            experienceBracket?: string | null;
            customerTypes?: string | null;
            candidateExpectations?: string | null;
          };
          user?: {
            firstName?: string | null;
            lastName?: string | null;
            phone?: string | null;
          };
        };

        if (!active) {
          return;
        }

        if (response.status === 401) {
          router.push("/");
          return;
        }

        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? "Failed to load onboarding data.");
          return;
        }

        const candidate = payload.candidate;
        const user = payload.user;

        setAgentTypes(parseMultiSelect(candidate.agentType));
        setEmploymentType(candidate.employmentType ?? "");
        setGeographicFocus(parseMultiSelect(candidate.geographicFocus));
        setLanguages(parseMultiSelect(candidate.languages));
        setEmploymentExtent(candidate.employmentExtent ?? "");
        setLeadOrigins(parseMultiSelect(candidate.leadTypes));
        setBaseSalary(
          candidate.baseSalaryExpectation != null
            ? String(candidate.baseSalaryExpectation)
            : "",
        );
        setTotalSalary(
          candidate.totalSalaryExpectation != null
            ? String(candidate.totalSalaryExpectation)
            : "",
        );
        setResidenceCity(candidate.residenceCity ?? candidate.city ?? "");
        setAvailability(candidate.availability ?? "");
        setExperienceBracket(candidate.experienceBracket ?? "no_experience");
        setCustomerTypes(candidate.customerTypes ?? "none_unknown");
        setFirstName(user?.firstName ?? "");
        setLastName(user?.lastName ?? "");
        setCandidateExpectations(candidate.candidateExpectations ?? "");
      } catch {
        if (!active) {
          return;
        }
        setError("Unexpected network error while loading onboarding data.");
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
  }, [router]);

  const completedMatchingCount = useMemo(() => {
    const checks = [
      agentTypes.length > 0,
      employmentType.trim().length > 0,
      geographicFocus.length > 0,
      languages.length > 0,
      employmentExtent.trim().length > 0,
      leadOrigins.length > 0,
      baseSalary.trim().length > 0,
      totalSalary.trim().length > 0,
    ];
    return checks.filter(Boolean).length;
  }, [
    agentTypes,
    employmentType,
    geographicFocus,
    languages,
    employmentExtent,
    leadOrigins,
    baseSalary,
    totalSalary,
  ]);

  const allRequiredComplete =
    completedMatchingCount === 8 &&
    residenceCity.trim().length > 0 &&
    firstName.trim().length > 0 &&
    lastName.trim().length > 0;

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

  const toggleMulti = (
    value: string,
    setter: Dispatch<SetStateAction<string[]>>,
  ) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };

  const optionLabel = (options: Array<{ value: string; label: string }>, value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

  const experienceLabel = optionLabel(REQUIRED_EXPERIENCE_OPTIONS, experienceBracket);

  const customerTypeLabels = (() => {
    const values = parseMultiSelect(customerTypes);
    if (!values.length) {
      return ["None/Unknown"];
    }
    return values.map((value) => optionLabel(CUSTOMER_TYPE_OPTIONS, value));
  })();

  const handleContinue = async () => {
    if (!allRequiredComplete || saving) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingStep: 2,
          onboardingCompleted: false,
          agentType: serializeMultiSelect(agentTypes) || null,
          employmentType: employmentType || null,
          geographicFocus: serializeMultiSelect(geographicFocus) || null,
          languages: serializeMultiSelect(languages) || null,
          employmentExtent: employmentExtent || null,
          leadTypes: serializeMultiSelect(leadOrigins) || null,
          baseSalaryExpectation: parseOptionalNumber(baseSalary),
          totalSalaryExpectation: parseOptionalNumber(totalSalary),
          residenceCity: residenceCity || null,
          availability: availability || null,
          firstName: firstName.trim() || null,
          lastName: lastName.trim() || null,
          candidateExpectations: candidateExpectations.trim() || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save step 1.");
        return;
      }

      router.push("/onboarding/candidate/step-3");
    } catch {
      setError("Unexpected network error while saving step 1.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <span className="text-[28px] font-semibold tracking-tight text-[#0b133a]" dir="ltr">
              clever<span className="text-[#2146f5]">.</span>
            </span>
          </div>

          <div className="mx-auto mt-12 w-full max-w-[760px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 1 - Mandatory Matching Inputs
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Complete all 8 matching criteria
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              These fields determine your compatibility score. Residence city is
              required but does not affect matching.
            </p>
            <div className="mt-4 inline-flex rounded-full bg-[#E8EEFF] px-4 py-2 text-xs font-semibold text-[#1C3ED6]">
              Completed: {completedMatchingCount}/8
            </div>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 grid w-full max-w-[760px] gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Mandatory matching inputs
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Agent type (select all that apply)
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SALES_INTERACTION_FORMAT_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleMulti(option.value, setAgentTypes)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${agentTypes.includes(option.value)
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
                  <select
                    value={employmentType}
                    onChange={(event) => setEmploymentType(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                  >
                    <option value="">Select</option>
                    {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Employment extent
                  <select
                    value={employmentExtent}
                    onChange={(event) => setEmploymentExtent(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                  >
                    <option value="">Select</option>
                    {EMPLOYMENT_SCOPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Geographic focus (select all that apply)
                  <div className="mt-2 flex flex-wrap gap-2">
                    {JOB_REGION_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleMulti(option.value, setGeographicFocus)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${geographicFocus.includes(option.value)
                          ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                          : "border-slate-200 text-slate-600"
                          }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </label>

                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Languages (select all that apply)
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LANGUAGE_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleMulti(option.value, setLanguages)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${languages.includes(option.value)
                          ? "border-[#2146f5] bg-[#E8EEFF] text-[#2146f5]"
                          : "border-slate-200 text-slate-600"
                          }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </label>

                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Lead origin (select all that apply)
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LEAD_ORIGIN_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleMulti(option.value, setLeadOrigins)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${leadOrigins.includes(option.value)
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
                    value={baseSalary}
                    onChange={(event) => setBaseSalary(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                    placeholder="e.g. 12000"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Total compensation minimum (ILS)
                  <input
                    value={totalSalary}
                    onChange={(event) => setTotalSalary(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                    placeholder="e.g. 18000"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Derived criteria</h2>
              <p className="mt-1 text-sm text-slate-600">
                Calculated from your employment history after onboarding.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-slate-600">Experience bracket</p>
                  <div className="mt-2 inline-flex rounded-full bg-[#F6F8FC] px-3 py-1 text-xs font-semibold text-slate-700">
                    {experienceLabel}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-600">Customer types</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {customerTypeLabels.map((label) => (
                      <span
                        key={label}
                        className="rounded-full bg-[#F6F8FC] px-3 py-1 text-xs font-semibold text-slate-700"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Personal details (required)
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  First name
                  <input
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                    placeholder="e.g. John"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Last name
                  <input
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700"
                    placeholder="e.g. Doe"
                  />
                </label>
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
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Candidate expectations (optional)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Share your preferences (e.g., student role, parent role, hybrid preference, team events, gym, meal card, parking, training fund, relocation, company size preferences, etc.)
              </p>
              <label className="mt-4 block text-sm font-medium text-slate-700">
                <textarea
                  value={candidateExpectations}
                  onChange={(event) => setCandidateExpectations(event.target.value)}
                  className="mt-2 min-h-[100px] w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-3 text-sm text-slate-700 focus:outline-none"
                  placeholder="e.g. Looking for hybrid work, prefer small companies, interested in training fund..."
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {loading ? (
                <p className="text-xs text-slate-500">Loading saved data...</p>
              ) : null}
              <button
                type="button"
                disabled={!allRequiredComplete || saving}
                onClick={handleContinue}
                className={`inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold text-white ${allRequiredComplete
                  ? "bg-[#2146f5]"
                  : "bg-slate-300 text-slate-600"
                  }`}
              >
                {saving ? "Saving..." : "Continue"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
