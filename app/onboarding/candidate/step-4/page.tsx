"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus } from "lucide-react";

export default function CandidateOnboardingStepFourPage() {
  const router = useRouter();
  const [educationOpen, setEducationOpen] = useState(true);
  const [trainingOpen, setTrainingOpen] = useState(true);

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
              Step 4 - Optional Enrichment
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Education and certifications
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Add optional records to improve profile quality. Your mandatory
              matching criteria are already captured from step 2.
            </p>
          </div>

          <div className="mx-auto mt-8 w-full max-w-[700px] space-y-8">
            <div className="rounded-2xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setEducationOpen((prev) => !prev)}
                className="flex w-full items-center justify-between px-5 py-4 text-sm font-semibold text-slate-900"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Add education
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition ${educationOpen ? "rotate-180" : ""}`}
                />
              </button>
              {educationOpen ? (
                <div className="border-t border-slate-100 px-5 py-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      Institution
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Degree / Program
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Start year
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      End year
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setTrainingOpen((prev) => !prev)}
                className="flex w-full items-center justify-between px-5 py-4 text-sm font-semibold text-slate-900"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Add certification / training
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition ${trainingOpen ? "rotate-180" : ""}`}
                />
              </button>
              {trainingOpen ? (
                <div className="border-t border-slate-100 px-5 py-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      Issuing organization
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Certification name
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Start year
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      End year
                      <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                    </label>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-[#2146f5]/20 bg-[#F3F6FF] p-5 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">Final review</p>
              <ul className="mt-2 space-y-1">
                <li>- Mandatory 10 criteria completed in step 2</li>
                <li>- Optional assessment can remain incomplete</li>
                <li>- You can edit profile fields later from dashboard</li>
              </ul>
            </div>
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-[700px] items-center gap-4">
            <button
              type="button"
              onClick={() => router.push("/dashboard/candidate")}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
            >
              Continue to dashboard
            </button>
            <button
              type="button"
              onClick={() => router.push("/onboarding/candidate/step-3")}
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
                <div className="ml-auto h-[6px] w-full rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">Step 4 of 4</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Optional records</p>
              <p className="text-sm text-white/80">
                Finalize profile and continue to candidate dashboard.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
