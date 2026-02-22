"use client";

import { useRouter } from "next/navigation";
import { BriefcaseBusiness, CreditCard, FileText, UploadCloud } from "lucide-react";

export default function EmployerOnboardingStepTwoPage() {
  const router = useRouter();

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
              Step 2 - Company and Publishing Setup
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Set your employer profile
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Finalize company details and review posting rules before opening
              your first job.
            </p>
          </div>

          <div className="mx-auto mt-8 grid w-full max-w-[760px] gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Company details
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Company name
                  <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Website
                  <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Industry
                  <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Company size
                  <input className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none" />
                </label>
              </div>
              <label className="mt-4 block text-sm font-medium text-slate-700">
                Company description
                <textarea className="mt-2 min-h-[110px] w-full rounded-xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none" />
              </label>
              <button
                type="button"
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                <UploadCloud className="h-4 w-4" />
                Upload company logo
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Subscription setup (required before publish)
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <label className="text-sm font-medium text-slate-700">
                  Plan type
                  <select className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none">
                    <option>Basic</option>
                    <option>Premium</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Number of postings
                  <select className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none">
                    <option>1 posting</option>
                    <option>3 postings</option>
                    <option>5 postings</option>
                    <option>10 postings</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Duration
                  <select className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none">
                    <option>2 weeks</option>
                    <option>4 weeks</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-[#2146f5]/20 bg-[#F3F6FF] p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Publishing rules from requirements
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-4">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <BriefcaseBusiness className="h-4 w-4 text-[#2146f5]" />
                    Matching logic
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    Every job posting must include 10 mandatory criteria. Any
                    update to those criteria recalculates candidate matching in real
                    time.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CreditCard className="h-4 w-4 text-[#2146f5]" />
                    Payment gate
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    A posting goes live only after payment. Drafts are unlimited
                    and do not consume purchased posting quota.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4 sm:col-span-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="h-4 w-4 text-[#2146f5]" />
                    Live posting constraints
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    Live jobs cannot be paused or frozen. Duration is fixed per
                    selected package (2 or 4 weeks).
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-[760px] items-center gap-4">
            <button
              type="button"
              onClick={() => router.push("/dashboard/employer")}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
            >
              Continue to employer dashboard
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
                <div className="ml-auto h-[6px] w-full rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">Step 2 of 2</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Company setup</p>
              <p className="text-sm text-white/80">
                After this step you can open jobs and proceed to payment before
                publishing.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
