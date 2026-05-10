"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import HelpHint from "@/app/components/HelpHint";
import { MultiSelect } from "@/app/components/MultiSelect";
import RequiredAsterisk from "@/app/components/RequiredAsterisk";
import RequiredFieldsHint from "@/app/components/RequiredFieldsHint";
import {
  EMPLOYMENT_SCOPE_OPTIONS,
  JOB_REGION_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
} from "@/lib/matching-criteria";
import { mergeCandidateDraft, readCandidateDraft } from "@/lib/onboarding-draft";

function RequiredFieldLabel({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-md font-medium text-slate-700 mt-0.5">{children}</span>
      <RequiredAsterisk className="text-md font-semibold text-rose-500" />
      {hint ? <HelpHint hint={hint} className="ms-1" /> : null}
    </div>
  );
}

export default function CandidateOnboardingStepThreePage() {
  const t = useTranslations("onboarding");
  const tTip = useTranslations("candidateTooltips");
  const router = useRouter();
  const [error, setError] = useState("");

  // Read the draft once at first render so the form is populated on the
  // initial paint instead of flashing empty → filled after a useEffect.
  // Returns null on the SSR pass; useEffect below is no longer needed for
  // the draft path because the lazy initializer covers it.
  const [initialDraft] = useState(() => readCandidateDraft());

  const [jobRegion, setJobRegion] = useState<string[]>(() => initialDraft?.jobRegion ?? []);
  const [agentTypes, setAgentTypes] = useState<string[]>(() => initialDraft?.agentTypes ?? []);
  const [employmentScope, setEmploymentScope] = useState<string[]>(
    () => initialDraft?.employmentScope ?? [],
  );
  const [baseSalary, setBaseSalary] = useState(() => initialDraft?.baseSalary ?? "");
  const [totalSalary, setTotalSalary] = useState(() => initialDraft?.totalSalary ?? "");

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
    router.prefetch("/onboarding/candidate/step-4");
    router.prefetch("/onboarding/candidate/step-2");
  }, [router]);

  const totalExceedsBase = useMemo(() => {
    const base = Number(baseSalary);
    const total = Number(totalSalary);
    if (!Number.isFinite(base) || !Number.isFinite(total)) return false;
    return total > base;
  }, [baseSalary, totalSalary]);

  const allRequiredComplete = useMemo(
    () =>
      jobRegion.length > 0 &&
      agentTypes.length > 0 &&
      employmentScope.length > 0 &&
      baseSalary.trim().length > 0 &&
      totalSalary.trim().length > 0 &&
      totalExceedsBase,
    [jobRegion, agentTypes, employmentScope, baseSalary, totalSalary, totalExceedsBase],
  );

  // Show the inline error only once both fields have values — don't scream at
  // the user while they're still typing the first number.
  const showTotalBelowBaseError =
    baseSalary.trim().length > 0 && totalSalary.trim().length > 0 && !totalExceedsBase;

  const [continuing, startContinuing] = useTransition();
  const [goingBack, startGoingBack] = useTransition();
  const navigating = continuing || goingBack;

  const handleContinue = () => {
    if (!allRequiredComplete) return;
    setError("");
    mergeCandidateDraft({
      jobRegion,
      agentTypes,
      employmentScope,
      baseSalary,
      totalSalary,
    });
    startContinuing(() => {
      router.push("/onboarding/candidate/step-4");
    });
  };

  const handleBack = () => {
    mergeCandidateDraft({
      jobRegion,
      agentTypes,
      employmentScope,
      baseSalary,
      totalSalary,
    });
    startGoingBack(() => {
      router.push("/onboarding/candidate/step-2");
    });
  };

  const totalSteps = 4;
  const currentStep = 3;
  const stepsRemaining = totalSteps - currentStep;
  const progressPercent = `${(currentStep / totalSteps) * 100}%`;

  return (
    <div className="onboarding-shell min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row" dir="rtl">
        <section className="onboarding-main-col flex flex-1 flex-col px-4 py-6 sm:px-14 sm:py-10 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt={t("common.logoAlt")}
              width={120}
              height={40}
              className="h-8 w-auto"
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
              <div
                className="onboarding-progress-fill h-[6px] rounded-full bg-[#12C7B1]"
                style={{ width: progressPercent }}
              />
            </div>
          </div>
          <div className="onboarding-copy mx-auto mt-8 w-full max-w-[760px]">
            <p className="text-md font-medium uppercase tracking-[0.2em] text-slate-500">{t("candidateStep3.kicker")}</p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{t("candidateStep3.title")}</h1>
            <p className="mt-3 text-md leading-7 text-slate-600">
              {t("candidateStep3.subtitle")}
            </p>
          </div>
          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}
          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_35px_rgba(15,23,42,0.08)]">
              <div className="onboarding-form-card p-8">
                <div className="mb-4 flex justify-end">
                  <RequiredFieldsHint />
                </div>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <RequiredFieldLabel hint={tTip("jobRegion")}>{t("candidateStep3.jobRegion")}</RequiredFieldLabel>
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
                      <RequiredFieldLabel hint={tTip("salesAgentType")}>{t("candidateStep3.salesAgentType")}</RequiredFieldLabel>
                      <MultiSelect
                        className="mt-2"
                        value={agentTypes}
                        options={salesFormatOptions}
                        onChange={setAgentTypes}
                        placeholder={t("candidateStep3.placeholderAgent")}
                      />
                    </div>
                    <div>
                      <RequiredFieldLabel hint={tTip("employmentScope")}>{t("candidateStep3.employmentScope")}</RequiredFieldLabel>
                      <MultiSelect
                        className="mt-2"
                        value={employmentScope}
                        options={employmentScopeOptions}
                        onChange={setEmploymentScope}
                        placeholder={t("candidateStep3.placeholderScope")}
                      />
                    </div>
                    <div>
                      <RequiredFieldLabel hint={tTip("baseSalaryMin")}>{t("candidateStep3.baseSalaryMin")}</RequiredFieldLabel>
                      <input
                        type="number"
                        value={baseSalary}
                        onChange={(e) => setBaseSalary(e.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                        placeholder={t("candidateStep3.placeholderSalary")}
                      />
                    </div>
                    <div>
                      <RequiredFieldLabel hint={tTip("totalCompMin")}>{t("candidateStep3.totalCompMin")}</RequiredFieldLabel>
                      <input
                        type="number"
                        value={totalSalary}
                        onChange={(e) => setTotalSalary(e.target.value)}
                        aria-invalid={showTotalBelowBaseError}
                        className={`mt-2 h-11 w-full rounded-xl border bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 ${showTotalBelowBaseError
                          ? "border-red-300 focus:ring-red-400/30"
                          : "border-slate-200 focus:ring-[#2146f5]/20"
                          }`}
                        placeholder={t("candidateStep3.placeholderTotal")}
                      />
                      {showTotalBelowBaseError ? (
                        <p className="mt-1 text-xs font-medium text-red-500">
                          {t("candidateStep3.errorTotalMustExceedBase")}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              <div className="onboarding-actions flex flex-wrap justify-end items-center justify-between gap-3 border-t border-slate-200 px-8 pb-8 pt-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={navigating}
                    onClick={handleBack}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#2146f5] px-10 py-3 text-sm font-semibold text-[#2146f5] cursor-pointer transition-all duration-200 ease-out hover:bg-[#2146f5]/5 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {goingBack ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {t("common.back")}
                  </button>
                  <button
                    type="button"
                    disabled={!allRequiredComplete || navigating}
                    onClick={handleContinue}
                    className={`inline-flex items-center justify-center gap-2 rounded-full px-10 py-3 text-sm font-semibold text-white transition-all duration-200 ease-out disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer active:scale-[0.98] ${allRequiredComplete ? "bg-[#2146f5] hover:brightness-110" : "bg-slate-300 text-slate-600"}`}
                  >
                    {continuing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {t("common.continue")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
        <aside className="onboarding-aside-col relative hidden min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:min-h-0 lg:self-start">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="w-full space-y-2">
              <p className="text-[40px] font-semibold">{t("candidateStep3.asideTitle")}</p>
              <p className="text-lg text-white/80">{t("candidateStep3.asideBody")}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
