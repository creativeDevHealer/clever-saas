"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const uploadCards = [
  { id: "resume", label: "סרטון אישי" },
  { id: "cover", label: "הקלטת מכירה" },
  { id: "other", label: "אחר" },
];

type UploadState = Record<string, File | null>;

export default function CandidateOnboardingStepThree() {
  const router = useRouter();
  const [uploads, setUploads] = useState<UploadState>({
    resume: null,
    cover: null,
    other: null,
  });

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
              קצת עלייך
            </p>
          </div>

          <form className="mx-auto mt-10 w-full max-w-[560px] space-y-6" dir="rtl">
            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>אודות</span>
              <textarea
                rows={4}
                className="min-h-[120px] rounded-2xl bg-[#EFF3F8] px-4 py-3 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>השגים</span>
              <textarea
                rows={4}
                className="min-h-[120px] rounded-2xl bg-[#EFF3F8] px-4 py-3 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>
          </form>

          <div className="mx-auto mt-10 w-full max-w-[560px] text-center" dir="rtl">
            <h3 className="text-xl font-semibold text-slate-900">
              התרשמות ישירה
            </h3>
            <p className="mt-2 text-xs leading-6 text-slate-500">
              לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית, סד אלקון
              קומציץ.
            </p>
          </div>

          <div className="mx-auto mt-8 w-full max-w-[560px]" dir="rtl">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {uploadCards.map((card) => {
                const isUploaded = Boolean(uploads[card.id]);
                return (
                  <label
                    key={card.id}
                    htmlFor={`upload-${card.id}`}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border p-6 text-center transition focus-within:border-[#2146f5] focus-within:bg-white ${
                      isUploaded
                        ? "border-[#2146f5] bg-white shadow-[0_12px_30px_rgba(33,70,245,0.15)]"
                        : "border-transparent bg-[#EFF3F8] hover:border-[#2146f5]/60"
                    }`}
                  >
                    <input
                      id={`upload-${card.id}`}
                      type="file"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setUploads((prev) => ({ ...prev, [card.id]: file }));
                      }}
                    />
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-inner">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8ECFF] text-[#2146f5]">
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
                    <span className="text-sm font-semibold text-[#2146f5]">
                      {card.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="mx-auto mt-12 flex w-full max-w-[560px] items-center gap-4" dir="ltr">
            <button
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
              type="button"
              onClick={() => router.push("/onboarding/candidate/step-4")}
            >
              <span dir="rtl">המשך</span>
            </button>
            <button
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
              type="button"
              onClick={() => router.push("/onboarding/candidate/step-2")}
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
                <div className="ml-auto h-[6px] w-[75%] rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">שלב 3 מתוך 4</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">צעד שלישי</p>
              <p className="text-[26px] font-semibold">לורם איפסום לורם</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
