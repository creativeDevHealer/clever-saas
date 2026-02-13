"use client";

import { useRouter } from "next/navigation";

export default function EmployerOnboardingStepTwo() {
  const router = useRouter();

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

          <div className="mx-auto mt-24 w-full max-w-[560px] text-center" dir="rtl">
            <p className="text-[32px] font-semibold text-slate-900 sm:text-[36px]">
              פרטי החברה
            </p>
          </div>

          <div className="mx-auto mt-8 w-full max-w-[560px]" dir="rtl">
            <p className="text-center text-sm font-medium text-slate-500">
              לוגו החברה
            </p>
            <div className="mt-6 flex items-center justify-center">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[#B7B7FF]/70 text-4xl font-semibold text-white shadow-[0_10px_25px_rgba(33,70,245,0.2)]">
                מ
                <span className="absolute -bottom-2 -left-2 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2146f5] text-white">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M19 7h-3l-2-2h-4l-2 2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                  </span>
                </span>
              </div>
            </div>
          </div>

          <form className="mx-auto mt-10 flex w-full max-w-[560px] flex-col gap-8" dir="rtl">
            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>שם החברה</span>
              <input
                type="text"
                className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>תיאור החברה</span>
              <textarea
                rows={4}
                className="min-h-[110px] rounded-2xl bg-[#EFF3F8] px-4 py-3 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>
          </form>

          <div className="mx-auto mt-12 flex w-full max-w-[560px] items-center gap-4" dir="ltr">
            <button
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
              type="button"
              onClick={() => router.push("/dashboard/employer")}
            >
              <span dir="rtl">צור חשבון</span>
            </button>
            <button
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
              type="button"
              onClick={() => router.push("/onboarding")}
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
                <div className="ml-auto h-[6px] w-full rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">שלב 2 מתוך 2</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">צעד שני</p>
              <p className="text-[26px] font-semibold">הגדרת פרטי החברה</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
