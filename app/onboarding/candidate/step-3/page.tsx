"use client";

import Image from "next/image";
import { AlertCircle, Check, ChevronDown, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  EMPLOYMENT_SCOPE_OPTIONS,
  JOB_REGION_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";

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

const DROPDOWN_OPEN_UP_THRESHOLD = 250;

type SelectProps = {
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  placeholder?: string;
};

function Select({ value, options, onChange, placeholder = "Select" }: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = typeof window !== "undefined" ? window.innerHeight - rect.bottom : 0;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
    setIsOpen(!isOpen);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="mt-2 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
      >
        <span className={selectedOption ? "text-slate-700" : "text-slate-400"}>
          {selectedOption?.label || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div className={`absolute z-40 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg ${openUp ? "bottom-full mb-1" : "top-full mt-1"}`}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm ${option.value === value ? "bg-[#F4F7FF] text-slate-900" : "bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              <span>{option.label}</span>
              {option.value === value ? <Check className="h-4 w-4 text-slate-500" /> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type MultiSelectProps = {
  value: string[];
  options: Array<{ value: string; label: string }>;
  onChange: (value: string[]) => void;
  placeholder?: string;
};

function MultiSelect({ value, options, onChange, placeholder = "Select" }: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayValue = selectedOptions.length > 0 ? selectedOptions.map((opt) => opt.label).join(", ") : placeholder;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = typeof window !== "undefined" ? window.innerHeight - rect.bottom : 0;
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
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="mt-2 flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
      >
        <span className={`min-w-0 flex-1 truncate text-left ${selectedOptions.length > 0 ? "text-slate-700" : "text-slate-400"}`} title={displayValue}>{displayValue}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div className={`absolute z-40 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg ${openUp ? "bottom-full mb-1" : "top-full mt-1"}`}>
          {options.map((option) => {
            const selected = value.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleOption(option.value)}
                className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm ${selected ? "bg-[#F4F7FF] text-slate-900" : "bg-white text-slate-700 hover:bg-slate-50"}`}
              >
                <span>{option.label}</span>
                {selected ? <Check className="h-4 w-4 text-slate-500" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function CandidateOnboardingStepThreePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [jobRegion, setJobRegion] = useState("");
  const [agentTypes, setAgentTypes] = useState<string[]>([]);
  const [employmentScope, setEmploymentScope] = useState<string[]>([]);
  const [baseSalary, setBaseSalary] = useState("");
  const [totalSalary, setTotalSalary] = useState("");

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/onboarding/candidate", { cache: "no-store" });
        const payload = (await response.json()) as {
          error?: string;
          candidate?: {
            jobRegion?: string | null;
            agentType?: string | null;
            employmentScope?: string | null;
            baseSalaryExpectation?: number | null;
            totalSalaryExpectation?: number | null;
          };
        };
        if (!active) return;
        if (response.status === 401) {
          router.push("/");
          return;
        }
        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? "Failed to load onboarding data.");
          return;
        }
        const c = payload.candidate;
        setJobRegion(c.jobRegion ?? "");
        setAgentTypes(parseMultiSelect(c.agentType));
        setEmploymentScope(parseMultiSelect(c.employmentScope));
        setBaseSalary(c.baseSalaryExpectation != null ? String(c.baseSalaryExpectation) : "");
        setTotalSalary(c.totalSalaryExpectation != null ? String(c.totalSalaryExpectation) : "");
      } catch {
        if (active) setError("Unexpected network error while loading onboarding data.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProfile();
    return () => { active = false; };
  }, [router]);

  const parseOptionalNumber = (value: string) => {
    const normalized = value.replace(/,/g, "").trim();
    if (!normalized) return null;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return null;
    return Math.max(0, Math.round(parsed));
  };

  const allRequiredComplete = useMemo(
    () =>
      jobRegion.trim().length > 0 &&
      agentTypes.length > 0 &&
      employmentScope.length > 0 &&
      baseSalary.trim().length > 0 &&
      totalSalary.trim().length > 0,
    [jobRegion, agentTypes, employmentScope, baseSalary, totalSalary],
  );

  const handleContinue = async () => {
    if (!allRequiredComplete || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingStep: 3,
          onboardingCompleted: false,
          jobRegion: jobRegion || null,
          agentType: serializeMultiSelect(agentTypes) || null,
          employmentScope: serializeMultiSelect(employmentScope) || null,
          baseSalaryExpectation: parseOptionalNumber(baseSalary),
          totalSalaryExpectation: parseOptionalNumber(totalSalary),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (response.status === 401) {
        router.push("/");
        return;
      }
      if (!response.ok) {
        setError(payload.error ?? "Failed to save step 3.");
        return;
      }
      router.push("/onboarding/candidate/step-4");
    } catch {
      setError("Unexpected network error while saving step 3.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FB]">
        <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
      </div>
    );
  }

  const totalSteps = 4;
  const currentStep = 3;
  const stepsRemaining = totalSteps - currentStep;
  const progressPercent = `${(currentStep / totalSteps) * 100}%`;

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt="clever."
              width={120}
              height={40}
              className="h-6 w-auto"
            />
          </div>
          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">Step 3 of 4</p>
              <p className="text-sm font-medium text-slate-500">{stepsRemaining} steps remaining</p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div className="h-[6px] rounded-full bg-[#12C7B1] transition-[width]" style={{ width: progressPercent }} />
            </div>
          </div>
          <div className="mx-auto mt-8 w-full max-w-[760px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">Step 3 - Work & compensation</p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">How you want to work and earn</h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Job region, sales agent type, employment scope, and compensation expectations.
            </p>
          </div>
          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}
          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-[0_12px_35px_rgba(15,23,42,0.08)]">
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>Job Region</RequiredFieldLabel>
                    <Select value={jobRegion} options={JOB_REGION_OPTIONS} onChange={setJobRegion} placeholder="Select region" />
                  </div>
                  <div>
                    <RequiredFieldLabel>Sales Agent Type</RequiredFieldLabel>
                    <MultiSelect value={agentTypes} options={SALES_INTERACTION_FORMAT_OPTIONS} onChange={setAgentTypes} placeholder="Select agent types" />
                  </div>
                </div>
                <div>
                  <RequiredFieldLabel>Employment Scope</RequiredFieldLabel>
                  <MultiSelect value={employmentScope} options={EMPLOYMENT_SCOPE_OPTIONS} onChange={setEmploymentScope} placeholder="Select employment scope" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>Base Salary Expectation (Min)</RequiredFieldLabel>
                    <input
                      type="number"
                      value={baseSalary}
                      onChange={(e) => setBaseSalary(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. 12000"
                    />
                  </div>
                  <div>
                    <RequiredFieldLabel>Total Compensation Expectation (Min)</RequiredFieldLabel>
                    <input
                      type="number"
                      value={totalSalary}
                      onChange={(e) => setTotalSalary(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. 18000"
                    />
                  </div>
                </div>
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                <div className="ml-auto flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => router.push("/onboarding/candidate/step-2")}
                    className="inline-flex items-center justify-center rounded-full border border-[#2146f5] px-10 py-3 text-sm font-semibold text-[#2146f5] cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={!allRequiredComplete || saving}
                    onClick={handleContinue}
                    className={`inline-flex items-center justify-center rounded-full px-10 py-3 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${allRequiredComplete ? "bg-[#2146f5]" : "bg-slate-300 text-slate-600"}`}
                  >
                    {saving ? "Saving..." : "Continue"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Work & compensation</p>
              <p className="text-base text-white/80">Region, agent type, scope, and salary expectations.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
