"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type OnboardingOption = "employer" | "jobseeker";

export default function OnboardingStepOne() {
  const [selected, setSelected] = useState<OnboardingOption>("jobseeker");
  const router = useRouter();
  const totalSteps = selected === "employer" ? 2 : 4;
  const progressPercent = `${Math.round((1 / totalSteps) * 100)}%`;

  return (
    <div className="min-h-screen bg-[#F7F8FB] font-sans text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-10 py-12 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <span
              className="text-[28px] font-semibold tracking-tight text-[#0b133a]"
              dir="ltr"
            >
              clever<span className="text-[#2146f5]">.</span>
            </span>
          </div>

          <div
            className="mx-auto mt-24 w-full max-w-[560px] text-center"
            dir="rtl"
          >
            <p className="text-[34px] font-medium leading-tight text-slate-900 sm:text-[38px]">
              לורם איפסום לורם איפסום
            </p>
            <p className="mt-3 text-[38px] font-semibold leading-tight text-slate-900 sm:text-[44px]">
              לורם איפסום לורם!
            </p>
            <p className="mx-auto mt-6 max-w-[480px] text-sm leading-7 text-slate-500">
              לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. נונסטי סולי
              קומציץ, בריקנה נונסטי לפרומי. קונסקטורר אדיפיסינג אלית, נונסטי
              סולי קומציץ.
            </p>
          </div>

          <div
            className="mx-auto mt-12 w-full max-w-[560px] space-y-6"
            dir="rtl"
          >
            <button
              type="button"
              onClick={() => setSelected("employer")}
              className={`flex w-full items-center gap-6 rounded-[24px] border bg-white p-6 text-right shadow-[0_18px_45px_rgba(15,23,42,0.08)] transition ${
                selected === "employer"
                  ? "border-[#2146f5] shadow-[0_24px_60px_rgba(33,70,245,0.18)]"
                  : "border-transparent"
              }`}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E8ECFF]">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C5D0FF]">
                  <div className="relative h-5 w-5 rounded-full bg-[#2146f5]">
                    <span className="absolute -bottom-1 -right-1 h-2 w-2 rounded-full bg-[#2146f5]" />
                  </div>
                </div>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-slate-900">
                  מעסיק (מגייס/ת)
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית, סד אלקון
                  נומסטי סולי קומציץ, קונסקטורר אדיפיסינג סום.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelected("jobseeker")}
              className={`flex w-full items-center gap-6 rounded-[24px] border bg-white p-6 text-right shadow-[0_18px_45px_rgba(15,23,42,0.08)] transition ${
                selected === "jobseeker"
                  ? "border-[#2146f5] shadow-[0_24px_60px_rgba(33,70,245,0.18)]"
                  : "border-transparent"
              }`}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E7F6F4]">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#BFF0E8]">
                  <div className="flex h-5 w-5 flex-col items-center justify-center gap-[2px]">
                    <span className="h-3 w-3 rounded-full bg-[#0AA98D]" />
                    <span className="h-1.5 w-3 rounded-full bg-[#0AA98D]" />
                  </div>
                </div>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-slate-900">
                  מחפש עבודה (סוכנת מכירות)
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית, סד אלקון
                  נומסטי סולי קומציץ, קונסקטורר אדיפיסינג סום.
                </p>
              </div>
            </button>
          </div>

          <div
            className="mx-auto mt-12 flex w-full max-w-[560px] items-center gap-4"
            dir="ltr"
          >
            <button
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
              type="button"
              onClick={() => {
                if (selected === "employer") {
                  router.push("/onboarding/employer/step-2");
                } else {
                  router.push("/onboarding/candidate/step-2");
                }
              }}
            >
              <span dir="rtl">המשך</span>
            </button>
            <button
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
              type="button"
            >
              <span dir="rtl">חזור</span>
            </button>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:min-h-screen">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />

          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right" dir="rtl">
            <div className="mt-6 w-full">
              <div className="h-[6px] w-full rounded-full bg-white/80">
                <div
                  className="ml-auto h-[6px] rounded-full bg-[#12C7B1] transition-[width]"
                  style={{ width: progressPercent }}
                />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">
              שלב 1 מתוך {totalSteps}
            </p>
            <div className="space-y-2 w-full">
              <p className="text-[26px] font-semibold">צעד ראשון</p>
              <p className="text-[26px] font-semibold">
                הגדרת סוג החשבון שלך
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
