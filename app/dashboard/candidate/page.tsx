"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import CandidateDashboardShell from "./components/CandidateDashboardShell";

type RecommendedJob = {
  id: string;
  company: string;
  title: string;
  location: string;
  agentType: string;
  availability: string;
  salaryRange: string;
  match: number;
  postedAt: string | null;
  applied: boolean;
};

function formatPostedAt(value: string | null) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB").format(date);
}

export default function CandidateDashboardPage() {
  const [jobs, setJobs] = useState<RecommendedJob[]>([]);
  const [query, setQuery] = useState("");
  const [agentTypeFilter, setAgentTypeFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [minSalaryFilter, setMinSalaryFilter] = useState("");
  const [maxSalaryFilter, setMaxSalaryFilter] = useState("");
  const [assessmentScores, setAssessmentScores] = useState<
    Array<{ name: string; score: number; average: number }>
  >([]);
  const [assessmentCompleted, setAssessmentCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (agentTypeFilter !== "all") params.set("agentType", agentTypeFilter);
      if (availabilityFilter !== "all") params.set("availability", availabilityFilter);
      if (minSalaryFilter.trim()) params.set("minSalary", minSalaryFilter.trim());
      if (maxSalaryFilter.trim()) params.set("maxSalary", maxSalaryFilter.trim());

      const [jobsResponse, assessmentResponse] = await Promise.all([
        fetch(`/api/jobs?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/assessment", { cache: "no-store" }),
      ]);
      const payload = (await jobsResponse.json()) as {
        error?: string;
        jobs?: Array<{
          id: string;
          employerName: string;
          title: string;
          agentType?: string | null;
          availability?: string | null;
          baseSalary?: number | null;
          totalSalary?: number | null;
          region?: string | null;
          city?: string | null;
          scorePercent: number;
          publishedAt?: string | null;
          applied: boolean;
        }>;
      };
      const assessmentPayload = (await assessmentResponse.json()) as {
        completed?: boolean;
        scores?: {
          confidenceScore: number;
          objectionHandlingScore: number;
          proactivityScore: number;
          resilienceScore: number;
        } | null;
      };

      if (jobsResponse.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!jobsResponse.ok || !payload.jobs) {
        setError(payload.error ?? "Failed to load jobs.");
        return;
      }

      setJobs(
        payload.jobs.map((job) => ({
          id: job.id,
          company: job.employerName,
          title: job.title,
          agentType: job.agentType ?? "-",
          availability: job.availability ?? "-",
          salaryRange:
            job.totalSalary != null || job.baseSalary != null
              ? `${job.baseSalary ?? 0} - ${job.totalSalary ?? job.baseSalary ?? 0}`
              : "-",
          location: [job.city, job.region].filter(Boolean).join(", ") || "-",
          match: job.scorePercent,
          postedAt: job.publishedAt ?? null,
          applied: job.applied,
        })),
      );

      setAssessmentCompleted(Boolean(assessmentPayload.completed));
      if (assessmentPayload.scores) {
        setAssessmentScores([
          {
            name: "Confidence",
            score: assessmentPayload.scores.confidenceScore,
            average: 66,
          },
          {
            name: "Objection Handling",
            score: assessmentPayload.scores.objectionHandlingScore,
            average: 63,
          },
          {
            name: "Proactivity",
            score: assessmentPayload.scores.proactivityScore,
            average: 68,
          },
          {
            name: "Resilience",
            score: assessmentPayload.scores.resilienceScore,
            average: 69,
          },
        ]);
      } else {
        setAssessmentScores([]);
      }
    } catch {
      setError("Unexpected network error while loading jobs.");
    } finally {
      setLoading(false);
    }
  }, [agentTypeFilter, availabilityFilter, maxSalaryFilter, minSalaryFilter, query]);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  const appliedCount = useMemo(
    () => jobs.filter((job) => job.applied).length,
    [jobs],
  );

  const applyToJob = async (id: string) => {
    if (applyingJobId) {
      return;
    }

    setApplyingJobId(id);
    setError("");

    try {
      const response = await fetch(`/api/jobs/${id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: null }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to apply for this job.");
        return;
      }

      setJobs((prev) =>
        prev.map((job) =>
          job.id === id ? { ...job, applied: true } : job,
        ),
      );
    } catch {
      setError("Unexpected network error while applying.");
    } finally {
      setApplyingJobId(null);
    }
  };

  return (
    <CandidateDashboardShell>
      <div className="space-y-6 px-6 py-6 text-slate-900 md:px-8 md:py-8" dir="rtl">
        <section className="grid gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Matched jobs
            </p>
            <p className="mt-2 text-2xl font-semibold">{jobs.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              High matches
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {jobs.filter((job) => job.match >= 88).length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Applied jobs
            </p>
            <p className="mt-2 text-2xl font-semibold">{appliedCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Assessment
            </p>
            <p className="mt-2 text-sm font-semibold text-[#1c3ed6]">
              {assessmentCompleted ? "Completed (one-time)" : "Not completed yet"}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="grid gap-3 md:grid-cols-5">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search job title / city"
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
            />
            <select
              value={agentTypeFilter}
              onChange={(event) => setAgentTypeFilter(event.target.value)}
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
            >
              <option value="all">All agent types</option>
              <option value="phone">Phone sales</option>
              <option value="field">Field sales</option>
              <option value="front">In-person sales</option>
              <option value="online">Online sales</option>
              <option value="commission">Commission-only</option>
            </select>
            <select
              value={availabilityFilter}
              onChange={(event) => setAvailabilityFilter(event.target.value)}
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
            >
              <option value="all">All availability</option>
              <option value="immediate">Immediate</option>
              <option value="week">Within week</option>
              <option value="month">Within month</option>
            </select>
            <input
              value={minSalaryFilter}
              onChange={(event) => setMinSalaryFilter(event.target.value)}
              placeholder="Min salary"
              inputMode="numeric"
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
            />
            <input
              value={maxSalaryFilter}
              onChange={(event) => setMaxSalaryFilter(event.target.value)}
              placeholder="Max salary"
              inputMode="numeric"
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
            />
          </div>
        </section>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold">Recommended Jobs</h2>
            <p className="text-xs text-slate-500">
              Ranked by mandatory-criteria compatibility
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3 text-right font-medium">Company</th>
                  <th className="px-5 py-3 text-right font-medium">Role</th>
                  <th className="px-5 py-3 text-right font-medium">Location</th>
                  <th className="px-5 py-3 text-right font-medium">Agent type</th>
                  <th className="px-5 py-3 text-right font-medium">Availability</th>
                  <th className="px-5 py-3 text-right font-medium">Salary</th>
                  <th className="px-5 py-3 text-right font-medium">Match</th>
                  <th className="px-5 py-3 text-right font-medium">Posted</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-t border-slate-200">
                    <td className="px-5 py-4">{job.company}</td>
                    <td className="px-5 py-4">{job.title}</td>
                    <td className="px-5 py-4">{job.location}</td>
                    <td className="px-5 py-4">{job.agentType}</td>
                    <td className="px-5 py-4">{job.availability}</td>
                    <td className="px-5 py-4">{job.salaryRange}</td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
                        {job.match}%
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-500">{formatPostedAt(job.postedAt)}</td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => applyToJob(job.id)}
                        disabled={job.applied || applyingJobId === job.id}
                        className="rounded-full bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {job.applied
                          ? "Applied"
                          : applyingJobId === job.id
                            ? "Applying..."
                            : "Apply"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {loading ? (
              <div className="border-t border-slate-200 px-5 py-6 text-center text-sm text-slate-500">
                Loading jobs...
              </div>
            ) : null}
            {!loading && jobs.length === 0 ? (
              <div className="border-t border-slate-200 px-5 py-6 text-center text-sm text-slate-500">
                No matched jobs yet.
              </div>
            ) : null}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold">Professional Sales Assessment</h2>
          <p className="mt-1 text-xs text-slate-500">
            Candidate score vs national average. No ranking and no pass/fail.
          </p>
          {assessmentScores.length > 0 ? (
            <div className="mt-4 space-y-3">
              {assessmentScores.map((skill) => (
                <div key={skill.name}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{skill.name}</span>
                    <span className="text-slate-500">
                      You: {skill.score}% | National: {skill.average}%
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-[#2146f5]"
                      style={{ width: `${skill.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              Assessment not completed yet.
            </p>
          )}
        </section>
      </div>
    </CandidateDashboardShell>
  );
}
