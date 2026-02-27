"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Star } from "lucide-react";

import CandidateDashboardShell from "../components/CandidateDashboardShell";

type ApplicationStatus = "new" | "contacted" | "interview" | "hired";

type JobApplication = {
  id: string;
  title: string;
  company: string;
  matchPercent: number;
  status: ApplicationStatus;
  updatedAt: string;
  bookmarked: boolean;
};

const statusUi: Record<ApplicationStatus, { label: string; className: string }> = {
  new: { label: "Application sent", className: "bg-[#EEF1FF] text-[#4B62D6]" },
  contacted: { label: "Contacted", className: "bg-[#E6F8F5] text-[#0f8f7d]" },
  interview: { label: "Interview scheduled", className: "bg-[#FFF4DE] text-[#A26A0A]" },
  hired: { label: "Hired", className: "bg-[#E7F8EA] text-[#3B8A4B]" },
};

export default function CandidateJobsPage() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [bookmarkingId, setBookmarkingId] = useState<string | null>(null);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/candidate/applications", {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        error?: string;
        applications?: Array<{
          id: string;
          fitPercent: number;
          stage: "NEW" | "CONTACTED" | "INTERVIEW" | "HIRED";
          bookmarked: boolean;
          updatedAt: string;
          job: {
            title: string;
          };
          employer: {
            name: string;
          };
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.applications) {
        setError(payload.error ?? "Failed to load applications.");
        return;
      }

      const formatter = new Intl.DateTimeFormat("en-GB", {
        dateStyle: "short",
      });

      setApplications(
        payload.applications.map((application) => ({
          id: application.id,
          title: application.job.title,
          company: application.employer.name,
          matchPercent: application.fitPercent,
          status: application.stage.toLowerCase() as ApplicationStatus,
          updatedAt: formatter.format(new Date(application.updatedAt)),
          bookmarked: application.bookmarked,
        })),
      );
    } catch {
      setError("Unexpected network error while loading applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);

  const visibleApplications = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((job) => {
      if (statusFilter !== "all" && job.status !== statusFilter) {
        return false;
      }
      if (bookmarkedOnly && !job.bookmarked) {
        return false;
      }
      if (!q) {
        return true;
      }
      return `${job.title} ${job.company}`.toLowerCase().includes(q);
    });
  }, [applications, statusFilter, search, bookmarkedOnly]);

  const withdraw = async (id: string) => {
    if (withdrawingId) {
      return;
    }

    setWithdrawingId(id);
    setError("");

    try {
      const response = await fetch(`/api/candidate/applications/${id}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to withdraw application.");
        return;
      }

      setApplications((prev) => prev.filter((job) => job.id !== id));
    } catch {
      setError("Unexpected network error while withdrawing.");
    } finally {
      setWithdrawingId(null);
    }
  };

  const toggleBookmark = async (id: string) => {
    if (bookmarkingId) {
      return;
    }

    const row = applications.find((job) => job.id === id);
    if (!row) {
      return;
    }

    setBookmarkingId(id);
    setError("");
    const nextState = !row.bookmarked;

    try {
      const response = await fetch(`/api/candidate/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmarked: nextState }),
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to update bookmarked state.");
        return;
      }

      setApplications((prev) =>
        prev.map((job) => (job.id === id ? { ...job, bookmarked: nextState } : job)),
      );
    } catch {
      setError("Unexpected network error while saving bookmark.");
    } finally {
      setBookmarkingId(null);
    }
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
              <option value="new">Application sent</option>
              <option value="contacted">Contacted</option>
              <option value="interview">Interview scheduled</option>
              <option value="hired">Hired</option>
            </select>
            <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={bookmarkedOnly}
                onChange={(event) => setBookmarkedOnly(event.target.checked)}
                className="h-4 w-4"
              />
              Starred only
            </label>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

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
                    <button
                      type="button"
                      onClick={() => toggleBookmark(job.id)}
                      disabled={bookmarkingId === job.id}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500"
                      aria-label={job.bookmarked ? "Remove bookmark" : "Bookmark application"}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          job.bookmarked ? "fill-[#F5B942] text-[#F5B942]" : ""
                        }`}
                      />
                    </button>
                    <span className="rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
                      Match {job.matchPercent}%
                    </span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusUi[job.status].className}`}>
                  {statusUi[job.status].label}
                </span>
                <button
                  type="button"
                  onClick={() => withdraw(job.id)}
                  disabled={withdrawingId === job.id}
                  className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
                >
                  {withdrawingId === job.id ? "Withdrawing..." : "Withdraw"}
                </button>
              </div>
            </div>
          ))}
          {!loading && visibleApplications.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No applications match the current filters.
            </div>
          ) : null}
          {loading ? (
            <div className="border-t border-slate-200 px-5 py-6 text-center text-sm text-slate-500">
              Loading applications...
            </div>
          ) : null}
        </div>
      </div>
    </CandidateDashboardShell>
  );
}
