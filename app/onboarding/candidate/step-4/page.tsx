"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CandidateOnboardingStepFour() {
  const router = useRouter();
  const [educationOpen, setEducationOpen] = useState(true);
  const [trainingOpen, setTrainingOpen] = useState(true);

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

          <div className="mx-auto mt-20 w-full max-w-[560px] text-center" dir="rtl">
            <p className="text-[32px] font-semibold text-slate-900 sm:text-[36px]">
              קצת על הכישורים שלך
            </p>
          </div>

          <div className="mx-auto mt-10 w-full max-w-[560px] space-y-10" dir="ltr">
            <div>
              <button
                type="button"
                onClick={() => setEducationOpen((prev) => !prev)}
                className="flex w-full items-center justify-end gap-2 text-right text-sm font-semibold text-slate-800"
              >
                <span>{educationOpen ? "-" : "+"}</span>
                <span>הוספת השכלה</span>
              </button>

              {educationOpen && (
                <div className="mt-6 space-y-6">
                  <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                    <span>שם המוסד</span>
                    <input
                      type="text"
                      className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                    />
                  </label>
                  <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                    <span>סוג השכלה</span>
                    <input
                      type="text"
                      className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                    />
                  </label>
                  <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                    <span>תחום לימודים</span>
                    <input
                      type="text"
                      className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                    />
                  </label>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                      <span>שנת התחלה</span>
                      <input
                        type="text"
                        className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                      />
                    </label>
                    <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                      <span>שנת סיום</span>
                      <input
                        type="text"
                        className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                onClick={() => setTrainingOpen((prev) => !prev)}
                className="flex w-full items-center justify-end gap-2 text-right text-sm font-semibold text-slate-800"
              >
                <span>{trainingOpen ? "-" : "+"}</span>
                <span>הוספת הכשרה</span>
              </button>

              {trainingOpen && (
                <div className="mt-6 space-y-6">
                  <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                    <span>העלאת קובץ חדש</span>
                    <div className="flex h-28 items-center justify-center rounded-2xl bg-[#EFF3F8]">
                      <div className="flex flex-col items-center gap-2 text-[#2146f5]">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-inner">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8ECFF]">
                            <svg
                              viewBox="0 0 24 24"
                              className="h-4 w-4"
                              aria-hidden="true"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 5v10" />
                              <path d="m8 9 4-4 4 4" />
                              <path d="M20 15v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4" />
                            </svg>
                          </span>
                        </span>
                        <span className="text-sm font-semibold">העלאת קובץ חדש</span>
                      </div>
                    </div>
                  </label>
                  <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                    <span>הגורם המסמיך</span>
                    <input
                      type="text"
                      className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                    />
                  </label>
                  <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                    <span>תקופת הכשרה</span>
                    <input
                      type="text"
                      className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                    />
                  </label>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                      <span>שנת התחלה</span>
                      <input
                        type="text"
                        className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                      />
                    </label>
                    <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                      <span>שנת סיום</span>
                      <input
                        type="text"
                        className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mx-auto mt-12 flex w-full max-w-[560px] items-center gap-4" dir="ltr">
            <button
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
              type="button"
              onClick={() => router.push("/dashboard/candidate")}
            >
              <span dir="rtl">המשך</span>
            </button>
            <button
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
              type="button"
              onClick={() => router.push("/onboarding/candidate/step-3")}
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
            <p className="text-sm font-medium text-white/80">שלב 4 מתוך 4</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">צעד רביעי</p>
              <p className="text-[26px] font-semibold">לורם איפסום לורם</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
