"use client";

import { useMemo, useState } from "react";

import CandidateDashboardShell from "./components/CandidateDashboardShell";

type RecommendedJob = {
  id: string;
  company: string;
  title: string;
  location: string;
  match: number;
  postedAt: string;
  applied: boolean;
};

const initialRecommendedJobs: RecommendedJob[] = [
  {
    id: "job-1",
    company: "Apex Growth",
    title: "Inbound Sales Specialist",
    location: "Tel Aviv",
    match: 92,
    postedAt: "Today",
    applied: false,
  },
  {
    id: "job-2",
    company: "Northline Labs",
    title: "Account Executive",
    location: "Hybrid - Center",
    match: 88,
    postedAt: "1 day ago",
    applied: false,
  },
  {
    id: "job-3",
    company: "Velocity Systems",
    title: "Phone Sales Representative",
    location: "Jerusalem",
    match: 84,
    postedAt: "2 days ago",
    applied: true,
  },
];

const assessmentSkills = [
  { name: "Confidence", score: 74, average: 66 },
  { name: "Objection Handling", score: 71, average: 63 },
  { name: "Proactivity", score: 79, average: 68 },
  { name: "Resilience", score: 76, average: 69 },
];

export default function CandidateDashboardPage() {
  const [jobs, setJobs] = useState(initialRecommendedJobs);

  const appliedCount = useMemo(
    () => jobs.filter((job) => job.applied).length,
    [jobs],
  );

  const applyToJob = (id: string) => {
    setJobs((prev) =>
      prev.map((job) =>
        job.id === id ? { ...job, applied: true } : job,
      ),
    );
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
              Completed (one-time)
            </p>
          </div>
        </section>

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
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
                        {job.match}%
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-500">{job.postedAt}</td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => applyToJob(job.id)}
                        disabled={job.applied}
                        className="rounded-full bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {job.applied ? "Applied" : "Apply"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold">Professional Sales Assessment</h2>
          <p className="mt-1 text-xs text-slate-500">
            Candidate score vs national average. No ranking and no pass/fail.
          </p>
          <div className="mt-4 space-y-3">
            {assessmentSkills.map((skill) => (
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
        </section>
      </div>
    </CandidateDashboardShell>
  );
}
