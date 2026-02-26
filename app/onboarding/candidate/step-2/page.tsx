"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const agentTypeOptions = [
  "Phone Sales",
  "Field Sales",
  "Inbound Sales",
  "Account Executive",
  "Digital Sales",
];

const availabilityOptions = [
  "Immediate",
  "Within 1 week",
  "Within 2 weeks",
  "Within 1 month",
  "More than 1 month",
];

const positionScopeOptions = ["Full-time", "Part-time", "Shift-based"];
const employmentTypeOptions = ["Employee", "Freelancer", "Hybrid"];
const interactionTypeOptions = ["Phone", "Zoom", "Face-to-face", "Mixed"];

const leadTypeOptions = [
  "Hot leads",
  "Warm leads",
  "Cold leads",
  "Self-generated",
  "Retention leads",
];

export default function CandidateOnboardingStepTwoPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [agentType, setAgentType] = useState("");
  const [availability, setAvailability] = useState("");
  const [selectedLeadTypes, setSelectedLeadTypes] = useState<string[]>([]);
  const [baseSalary, setBaseSalary] = useState("");
  const [totalSalary, setTotalSalary] = useState("");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [positionScope, setPositionScope] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [interactionType, setInteractionType] = useState("");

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
            availability?: string | null;
            leadTypes?: string | null;
            baseSalaryExpectation?: number | null;
            totalSalaryExpectation?: number | null;
            region?: string | null;
            city?: string | null;
            positionScope?: string | null;
            employmentType?: string | null;
            interactionType?: string | null;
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

        setAgentType(candidate.agentType ?? "");
        setAvailability(candidate.availability ?? "");
        setSelectedLeadTypes(
          candidate.leadTypes
            ? candidate.leadTypes
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean)
            : [],
        );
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
        setRegion(candidate.region ?? "");
        setCity(candidate.city ?? "");
        setPositionScope(candidate.positionScope ?? "");
        setEmploymentType(candidate.employmentType ?? "");
        setInteractionType(candidate.interactionType ?? "");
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

  const completedCount = useMemo(() => {
    const checks = [
      agentType.trim().length > 0,
      availability.trim().length > 0,
      selectedLeadTypes.length > 0,
      baseSalary.trim().length > 0,
      totalSalary.trim().length > 0,
      region.trim().length > 0,
      city.trim().length > 0,
      positionScope.trim().length > 0,
      employmentType.trim().length > 0,
      interactionType.trim().length > 0,
    ];
    return checks.filter(Boolean).length;
  }, [
    agentType,
    availability,
    selectedLeadTypes,
    baseSalary,
    totalSalary,
    region,
    city,
    positionScope,
    employmentType,
    interactionType,
  ]);

  const allRequiredComplete = completedCount === 10;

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

  const toggleLeadType = (value: string) => {
    setSelectedLeadTypes((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };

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
          agentType: agentType || null,
          availability: availability || null,
          leadTypes: selectedLeadTypes.length > 0 ? selectedLeadTypes.join(", ") : null,
          baseSalaryExpectation: parseOptionalNumber(baseSalary),
          totalSalaryExpectation: parseOptionalNumber(totalSalary),
          region: region || null,
          city: city || null,
          positionScope: positionScope || null,
          employmentType: employmentType || null,
          interactionType: interactionType || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save step 2.");
        return;
      }

      router.push("/onboarding/candidate/step-3");
    } catch {
      setError("Unexpected network error while saving step 2.");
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

          <div className="mx-auto mt-12 w-full max-w-[700px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 2 - Mandatory Matching Criteria
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Complete all 10 required criteria
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              These fields directly affect your compatibility score and are
              recalculated in real-time whenever you update them.
            </p>
            <div className="mt-4 inline-flex rounded-full bg-[#E8EEFF] px-4 py-2 text-xs font-semibold text-[#1C3ED6]">
              Completed: {completedCount}/10
            </div>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[700px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 grid w-full max-w-[700px] gap-5 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              1. Agent type
              <select
                value={agentType}
                onChange={(event) => setAgentType(event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              >
                <option value="">Select</option>
                {agentTypeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700">
              2. Availability
              <select
                value={availability}
                onChange={(event) => setAvailability(event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              >
                <option value="">Select</option>
                {availabilityOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700">
              4. Base salary expectation
              <input
                value={baseSalary}
                onChange={(event) => setBaseSalary(event.target.value)}
                placeholder="e.g. 8,000"
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              5. Total compensation expectation
              <input
                value={totalSalary}
                onChange={(event) => setTotalSalary(event.target.value)}
                placeholder="e.g. 16,000"
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              6. Region
              <input
                value={region}
                onChange={(event) => setRegion(event.target.value)}
                placeholder="e.g. Center"
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              7. City
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="e.g. Tel Aviv"
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              8. Position scope
              <select
                value={positionScope}
                onChange={(event) => setPositionScope(event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              >
                <option value="">Select</option>
                {positionScopeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700">
              9. Employment type
              <select
                value={employmentType}
                onChange={(event) => setEmploymentType(event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              >
                <option value="">Select</option>
                {employmentTypeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="sm:col-span-2 text-sm font-medium text-slate-700">
              10. Interaction type
              <select
                value={interactionType}
                onChange={(event) => setInteractionType(event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              >
                <option value="">Select</option>
                {interactionTypeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <div className="sm:col-span-2 text-sm font-medium text-slate-700">
              <div>3. Lead type preference (select at least one)</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {leadTypeOptions.map((option) => {
                  const selected = selectedLeadTypes.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => toggleLeadType(option)}
                      className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#2440D6]"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-[700px] items-center gap-4">
            <button
              type="button"
              onClick={handleContinue}
              disabled={!allRequiredComplete || saving || loading}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {saving ? "Saving..." : "Continue"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/onboarding")}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
            >
              Back
            </button>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:min-h-screen">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="mt-6 w-full">
              <div className="h-[6px] w-full rounded-full bg-white/80">
                <div className="ml-auto h-[6px] w-1/2 rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">Step 2 of 4</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Mandatory criteria</p>
              <p className="text-sm text-white/80">
                Fill all 10 required matching fields to continue.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
