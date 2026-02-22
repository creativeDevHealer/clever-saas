"use client";

import { useMemo, useState } from "react";

import CandidateDashboardShell from "../components/CandidateDashboardShell";

type ApplicationStatus = "applied" | "message" | "interview" | "offer";

type JobApplication = {
  id: string;
  title: string;
  company: string;
  matchPercent: number;
  status: ApplicationStatus;
  updatedAt: string;
};

const initialJobs: JobApplication[] = [
  {
    id: "app-1",
    title: "Inbound Sales Specialist",
    company: "Apex Growth",
    matchPercent: 92,
    status: "interview",
    updatedAt: "Today 11:00",
  },
  {
    id: "app-2",
    title: "Account Executive",
    company: "Northline Labs",
    matchPercent: 88,
    status: "message",
    updatedAt: "Yesterday 15:20",
  },
  {
    id: "app-3",
    title: "Phone Sales Consultant",
    company: "Signal Retail",
    matchPercent: 84,
    status: "applied",
    updatedAt: "2 days ago",
  },
];

const statusUi: Record<ApplicationStatus, { label: string; className: string }> = {
  applied: { label: "Application sent", className: "bg-[#EEF1FF] text-[#4B62D6]" },
  message: { label: "Message received", className: "bg-[#E6F8F5] text-[#0f8f7d]" },
  interview: { label: "Interview scheduled", className: "bg-[#FFF4DE] text-[#A26A0A]" },
  offer: { label: "Offer", className: "bg-[#E7F8EA] text-[#3B8A4B]" },
};

export default function CandidateJobsPage() {
  const [applications, setApplications] = useState(initialJobs);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [search, setSearch] = useState("");

  const visibleApplications = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((job) => {
      if (statusFilter !== "all" && job.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return `${job.title} ${job.company}`.toLowerCase().includes(q);
    });
  }, [applications, statusFilter, search]);

  const withdraw = (id: string) => {
    setApplications((prev) => prev.filter((job) => job.id !== id));
  };

  return (
    <CandidateDashboardShell>
      <div className="space-y-4 px-6 py-6 md:px-8 md:py-8" dir="rtl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-right">
            <h1 className="text-xl font-semibold text-slate-900">My Applications</h1>
            <p className="text-sm text-slate-600">
              Track every job application from submission to offer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder="Search by company or role"
            />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as ApplicationStatus | "all")}
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
            >
              <option value="all">All statuses</option>
              <option value="applied">Application sent</option>
              <option value="message">Message received</option>
              <option value="interview">Interview scheduled</option>
              <option value="offer">Offer</option>
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          {visibleApplications.map((job, index) => (
            <div
              key={job.id}
              className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${
                index === 0 ? "" : "border-t border-slate-200"
              }`}
            >
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-900">{job.title}</p>
                <p className="text-xs text-slate-500">{job.company}</p>
                <p className="mt-1 text-[11px] text-slate-400">Updated: {job.updatedAt}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
                  Match {job.matchPercent}%
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusUi[job.status].className}`}>
                  {statusUi[job.status].label}
                </span>
                <button
                  type="button"
                  onClick={() => withdraw(job.id)}
                  className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
                >
                  Withdraw
                </button>
              </div>
            </div>
          ))}
          {visibleApplications.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No applications match the current filters.
            </div>
          ) : null}
        </div>
      </div>
    </CandidateDashboardShell>
  );
}
