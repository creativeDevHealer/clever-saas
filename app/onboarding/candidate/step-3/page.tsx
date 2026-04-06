"use client";

import Image from "next/image";
import { AlertCircle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { MultiSelect } from "@/app/components/MultiSelect";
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

export default function CandidateOnboardingStepThreePage() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [jobRegion, setJobRegion] = useState<string[]>([]);
  const [agentTypes, setAgentTypes] = useState<string[]>([]);
  const [employmentScope, setEmploymentScope] = useState<string[]>([]);
  const [baseSalary, setBaseSalary] = useState("");
  const [totalSalary, setTotalSalary] = useState("");

  const jobRegionOptions = useMemo(
    () =>
      JOB_REGION_OPTIONS.map((o) => ({
        value: o.value,
        label: t(`matching.jobRegion.${o.value}` as Parameters<typeof t>[0]),
      })),
    [t],
  );
  const salesFormatOptions = useMemo(
    () =>
      SALES_INTERACTION_FORMAT_OPTIONS.map((o) => ({
        value: o.value,
        label: t(`matching.salesFormat.${o.value}` as Parameters<typeof t>[0]),
      })),
    [t],
  );
  const employmentScopeOptions = useMemo(
    () =>
      EMPLOYMENT_SCOPE_OPTIONS.map((o) => ({
        value: o.value,
        label: t(`matching.employmentScope.${o.value}` as Parameters<typeof t>[0]),
      })),
    [t],
  );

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
          setError(payload.error ?? t("common.errorLoad"));
          return;
        }
        const c = payload.candidate;
        setJobRegion(parseMultiSelect(c.jobRegion));
        setAgentTypes(parseMultiSelect(c.agentType));
        setEmploymentScope(parseMultiSelect(c.employmentScope));
        setBaseSalary(c.baseSalaryExpectation != null ? String(c.baseSalaryExpectation) : "");
        setTotalSalary(c.totalSalaryExpectation != null ? String(c.totalSalaryExpectation) : "");
      } catch {
        if (active) setError(t("common.errorNetworkLoad"));
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProfile();
    return () => { active = false; };
  }, [router, t]);

  const parseOptionalNumber = (value: string) => {
    const normalized = value.replace(/,/g, "").trim();
    if (!normalized) return null;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return null;
    return Math.max(0, Math.round(parsed));
  };

  const allRequiredComplete = useMemo(
    () =>
      jobRegion.length > 0 &&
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
          jobRegion: serializeMultiSelect(jobRegion) || null,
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
        setError(payload.error ?? t("common.errorSaveStep3"));
        return;
      }
      router.push("/onboarding/candidate/step-4");
    } catch {
      setError(t("common.errorNetworkSave"));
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
      <div className="flex min-h-screen flex-col lg:flex-row" dir="rtl">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt={t("common.logoAlt")}
              width={120}
              height={40}
              className="h-6 w-auto"
            />
          </div>
          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">
                {t("common.stepProgress", { current: currentStep, total: totalSteps })}
              </p>
              <p className="text-sm font-medium text-slate-500">
                {t("common.stepsRemaining", { count: stepsRemaining })}
              </p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div className="h-[6px] rounded-full bg-[#12C7B1] transition-[width]" style={{ width: progressPercent }} />
            </div>
          </div>
          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">{t("candidateStep3.kicker")}</p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{t("candidateStep3.title")}</h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              {t("candidateStep3.subtitle")}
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
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <RequiredFieldLabel>{t("candidateStep3.jobRegion")}</RequiredFieldLabel>
                    <MultiSelect
                      className="mt-2"
                      value={jobRegion}
                      options={jobRegionOptions}
                      onChange={(next) => {
                        if (next.length <= 2) {
                          setJobRegion(next);
                        }
                      }}
                      placeholder={t("candidateStep3.placeholderRegions")}
                    />
                  </div>
                  <div>
                    <RequiredFieldLabel>{t("candidateStep3.salesAgentType")}</RequiredFieldLabel>
                    <MultiSelect
                      className="mt-2"
                      value={agentTypes}
                      options={salesFormatOptions}
                      onChange={setAgentTypes}
                      placeholder={t("candidateStep3.placeholderAgent")}
                    />
                  </div>
                  <div>
                    <RequiredFieldLabel>{t("candidateStep3.employmentScope")}</RequiredFieldLabel>
                    <MultiSelect
                      className="mt-2"
                      value={employmentScope}
                      options={employmentScopeOptions}
                      onChange={setEmploymentScope}
                      placeholder={t("candidateStep3.placeholderScope")}
                    />
                  </div>
                  <div>
                    <RequiredFieldLabel>{t("candidateStep3.baseSalaryMin")}</RequiredFieldLabel>
                    <input
                      type="number"
                      value={baseSalary}
                      onChange={(e) => setBaseSalary(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={t("candidateStep3.placeholderSalary")}
                    />
                  </div>
                  <div>
                    <RequiredFieldLabel>{t("candidateStep3.totalCompMin")}</RequiredFieldLabel>
                    <input
                      type="number"
                      value={totalSalary}
                      onChange={(e) => setTotalSalary(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={t("candidateStep3.placeholderTotal")}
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
                    {t("common.back")}
                  </button>
                  <button
                    type="button"
                    disabled={!allRequiredComplete || saving}
                    onClick={handleContinue}
                    className={`inline-flex items-center justify-center rounded-full px-10 py-3 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${allRequiredComplete ? "bg-[#2146f5]" : "bg-slate-300 text-slate-600"}`}
                  >
                    {saving ? t("common.saving") : t("common.continue")}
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
              <p className="text-[26px] font-semibold">{t("candidateStep3.asideTitle")}</p>
              <p className="text-base text-white/80">{t("candidateStep3.asideBody")}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
