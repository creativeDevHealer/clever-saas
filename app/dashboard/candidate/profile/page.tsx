"use client";

import { useEffect, useMemo, useState } from "react";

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
  agentType: "",
  availability: "",
  leadTypes: "",
  baseSalary: "",
  totalSalary: "",
  region: "",
  city: "",
  positionScope: "",
  employmentType: "",
  interactionType: "",
};

export default function CandidateProfilePage() {
  const [criteria, setCriteria] = useState(defaultCriteria);
  const [loading, setLoading] = useState(true);
  const [hideCurrentEmployer, setHideCurrentEmployer] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/onboarding/candidate", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          error?: string;
          candidate?: {
            agentType?: string | null;
            availability?: string | null;
            leadTypes?: string | null;
            baseSalaryExpectation?: number | null;
            totalSalaryExpectation?: number | null;
            region?: string | null;
            city?: string | null;
            positionScope?: string | null;
            employmentType?: string | null;
            interactionType?: string | null;
            hideCurrentEmployer?: boolean;
          };
        };

        if (!active) {
          return;
        }

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? "Failed to load candidate profile.");
          return;
        }

        const candidate = payload.candidate;
        setCriteria({
          agentType: candidate.agentType ?? "",
          availability: candidate.availability ?? "",
          leadTypes: candidate.leadTypes ?? "",
          baseSalary:
            candidate.baseSalaryExpectation != null
              ? String(candidate.baseSalaryExpectation)
              : "",
          totalSalary:
            candidate.totalSalaryExpectation != null
              ? String(candidate.totalSalaryExpectation)
              : "",
          region: candidate.region ?? "",
          city: candidate.city ?? "",
          positionScope: candidate.positionScope ?? "",
          employmentType: candidate.employmentType ?? "",
          interactionType: candidate.interactionType ?? "",
        });
        setHideCurrentEmployer(Boolean(candidate.hideCurrentEmployer));
      } catch {
        if (!active) {
          return;
        }
        setError("Unexpected network error while loading profile.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      active = false;
    };
  }, []);

  const completedCount = useMemo(
    () => Object.values(criteria).filter((value) => value.trim().length > 0).length,
    [criteria],
  );

  const parseOptionalNumber = (value: string) => {
    const normalized = value.replace(/,/g, "").trim();
    if (!normalized) {
      return null;
    }

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      return null;
    }

    return Math.max(0, Math.round(parsed));
  };

  const saveChanges = async () => {
    if (saving) {
      return;
    }

    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentType: criteria.agentType || null,
          availability: criteria.availability || null,
          leadTypes: criteria.leadTypes || null,
          baseSalaryExpectation: parseOptionalNumber(criteria.baseSalary),
          totalSalaryExpectation: parseOptionalNumber(criteria.totalSalary),
          region: criteria.region || null,
          city: criteria.city || null,
          positionScope: criteria.positionScope || null,
          employmentType: criteria.employmentType || null,
          interactionType: criteria.interactionType || null,
          hideCurrentEmployer,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save profile.");
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch {
      setError("Unexpected network error while saving profile.");
    } finally {
      setSaving(false);
    }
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

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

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
          {loading ? (
            <p className="mt-4 text-xs text-slate-500">Loading saved profile data...</p>
          ) : null}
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
            disabled={saving}
            className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
          >
            {saving ? "Saving..." : "Save updates"}
          </button>
        </div>
      </div>
    </CandidateDashboardShell>
  );
}
