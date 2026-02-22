"use client";

import { useMemo, useState } from "react";

import CandidateDashboardShell from "../components/CandidateDashboardShell";

type CriteriaState = {
  agentType: string;
  availability: string;
  leadTypes: string;
  baseSalary: string;
  totalSalary: string;
  region: string;
  city: string;
  positionScope: string;
  employmentType: string;
  interactionType: string;
};

const defaultCriteria: CriteriaState = {
  agentType: "Phone Sales",
  availability: "Immediate",
  leadTypes: "Hot leads, Warm leads",
  baseSalary: "8,000",
  totalSalary: "14,000",
  region: "Center",
  city: "Tel Aviv",
  positionScope: "Full-time",
  employmentType: "Employee",
  interactionType: "Phone + Zoom",
};

export default function CandidateProfilePage() {
  const [criteria, setCriteria] = useState(defaultCriteria);
  const [hideCurrentEmployer, setHideCurrentEmployer] = useState(false);
  const [saved, setSaved] = useState(false);

  const completedCount = useMemo(
    () => Object.values(criteria).filter((value) => value.trim().length > 0).length,
    [criteria],
  );

  const saveChanges = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  };

  return (
    <CandidateDashboardShell>
      <div className="space-y-6 px-6 py-6 md:px-8 md:py-8" dir="rtl">
        <div className="text-right">
          <h1 className="text-xl font-semibold text-slate-900">Profile & Criteria</h1>
          <p className="text-sm text-slate-600">
            Update mandatory criteria and profile privacy behavior.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Mandatory matching criteria</h2>
            <span className="rounded-full bg-[#E8EEFF] px-3 py-1 text-xs font-semibold text-[#2146f5]">
              Completed {completedCount}/10
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Changes here recalculate job compatibility percentages in real time.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {Object.entries(criteria).map(([key, value]) => (
              <label key={key} className="text-sm font-medium text-slate-700">
                <span className="capitalize">{key.replace(/([A-Z])/g, " $1")}</span>
                <input
                  value={value}
                  onChange={(event) =>
                    setCriteria((prev) => ({ ...prev, [key]: event.target.value }))
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                />
              </label>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Privacy mode</h2>
          <p className="mt-1 text-sm text-slate-600">
            Hide current employer name while keeping role and experience visible.
          </p>
          <label className="mt-4 inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={hideCurrentEmployer}
              onChange={(event) => setHideCurrentEmployer(event.target.checked)}
              className="h-4 w-4"
            />
            Enable current employer anonymity
          </label>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Professional Sales Assessment</h2>
          <p className="mt-1 text-sm text-slate-600">
            Assessment is optional and one-time only in the current product scope.
          </p>
          <div className="mt-4 inline-flex rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
            Completed (locked)
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          {saved ? (
            <span className="text-xs font-medium text-[#0f8f7d]">Saved successfully.</span>
          ) : null}
          <button
            type="button"
            onClick={saveChanges}
            className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white"
          >
            Save updates
          </button>
        </div>
      </div>
    </CandidateDashboardShell>
  );
}
