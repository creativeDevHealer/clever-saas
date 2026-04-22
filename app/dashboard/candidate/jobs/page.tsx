"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import LoadMoreButton from "../../components/LoadMoreButton";
import CandidateApplicationsGrid from "../components/CandidateApplicationsGrid";
import CandidateDashboardShell from "../components/CandidateDashboardShell";
import CandidateFilterSelect from "../components/CandidateFilterSelect";
import CandidateJobDetailsModal from "../components/CandidateJobDetailsModal";

const PAGE_SIZE = 20;

type ApplicationStatus = "new" | "contacted" | "interview" | "hired";

type JobApplication = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  employerAnonymous?: boolean;
  matchPercent: number;
  status: ApplicationStatus;
  updatedAt: string;
  bookmarked: boolean;
  note: string | null;
};

export default function CandidateJobsPage() {
  const t = useTranslations("candidateApplications");
  const locale = useLocale();
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [bookmarkingId, setBookmarkingId] = useState<string | null>(null);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [selectedNoteLoading, setSelectedNoteLoading] = useState(false);
  const [selectedNoteApplicationId, setSelectedNoteApplicationId] = useState<string | null>(null);
  const [jobDetailsJobId, setJobDetailsJobId] = useState<string | null>(null);

  const fetchApplications = useCallback(async (pageNum: number, append: boolean) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const response = await fetch(
        `/api/candidate/applications?page=${pageNum}&pageSize=${PAGE_SIZE}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as {
        error?: string;
        hasMore?: boolean;
        applications?: Array<{
          id: string;
          fitPercent: number;
          stage: "NEW" | "CONTACTED" | "INTERVIEW" | "HIRED";
          bookmarked: boolean;
          note: string | null;
          updatedAt: string;
          job: {
            id: string;
            title: string;
          };
          employer: {
            name: string;
            employerAnonymous?: boolean;
          };
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.applications) {
        setError(payload.error ?? t("errorLoad"));
        return;
      }

      const intlLocale = locale === "he" ? "he-IL" : "en-GB";
      const formatter = new Intl.DateTimeFormat(intlLocale, {
        dateStyle: "short",
      });

      const mapped = payload.applications.map((application) => ({
        id: application.id,
        jobId: application.job.id,
        title: application.job.title,
        company: application.employer.name,
        employerAnonymous: Boolean(application.employer.employerAnonymous),
        matchPercent: application.fitPercent,
        status: application.stage.toLowerCase() as ApplicationStatus,
        updatedAt: formatter.format(new Date(application.updatedAt)),
        bookmarked: application.bookmarked,
        note: application.note,
      }));

      setApplications((prev) => (append ? [...prev, ...mapped] : mapped));
      setHasMore(Boolean(payload.hasMore));
      setPage(pageNum);
    } catch {
      setError(t("errorNetwork"));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [locale, t]);

  useEffect(() => {
    void fetchApplications(1, false);
  }, [fetchApplications]);

  const handleLoadMore = useCallback(() => {
    void fetchApplications(page + 1, true);
  }, [fetchApplications, page]);

  const statusFilterOptions = useMemo(
    () => [
      { value: "all" as const, label: t("filterAll") },
      { value: "new" as const, label: t("filterNew") },
      { value: "contacted" as const, label: t("filterContacted") },
      { value: "interview" as const, label: t("filterInterview") },
      { value: "hired" as const, label: t("filterHired") },
    ],
    [t],
  );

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

  const withdraw = async (id: string): Promise<boolean> => {
    if (withdrawingId) {
      return false;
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
        return false;
      }

      if (!response.ok) {
        setError(payload.error ?? t("errorWithdraw"));
        return false;
      }

      setApplications((prev) => prev.filter((job) => job.id !== id));
      return true;
    } catch {
      setError(t("errorNetworkWithdraw"));
      return false;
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
        setError(payload.error ?? t("errorBookmark"));
        return;
      }

      setApplications((prev) =>
        prev.map((job) => (job.id === id ? { ...job, bookmarked: nextState } : job)),
      );
    } catch {
      setError(t("errorNetworkBookmark"));
    } finally {
      setBookmarkingId(null);
    }
  };

  return (
    <CandidateDashboardShell>
      <div className="space-y-4 px-6 py-6 md:px-8 md:py-8" dir="rtl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-right">
            <h1 className="text-xl font-semibold text-slate-900">{t("title")}</h1>
            <p className="text-sm text-slate-600">{t("subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder={t("searchPlaceholder")}
            />
            <CandidateFilterSelect
              value={statusFilter}
              onChange={(value) => setStatusFilter(value as ApplicationStatus | "all")}
              options={statusFilterOptions}
              placeholder={t("filterAll")}
              className="w-[180px]"
            />
            <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={bookmarkedOnly}
                onChange={(event) => setBookmarkedOnly(event.target.checked)}
                className="h-4 w-4"
              />
              {t("starredOnly")}
            </label>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        <CandidateApplicationsGrid
          applications={visibleApplications}
          loading={loading}
          onWithdraw={withdraw}
          onToggleBookmark={toggleBookmark}
          onViewNote={(applicationId) => {
            setSelectedNoteApplicationId(applicationId);
            setSelectedNote(null);
            setSelectedNoteLoading(true);
            setNoteModalOpen(true);

            void (async () => {
              try {
                const response = await fetch(`/api/candidate/applications/${applicationId}`, {
                  cache: "no-store",
                });
                const payload = (await response.json()) as {
                  error?: string;
                  application?: { id: string; note: string | null };
                };

                if (response.status === 401) {
                  window.location.href = "/";
                  return;
                }

                if (!response.ok || !payload.application) {
                  setSelectedNote(null);
                  return;
                }

                setSelectedNote(payload.application.note ?? null);
              } catch {
                setSelectedNote(null);
              } finally {
                setSelectedNoteLoading(false);
              }
            })();
          }}
          onViewJobDetails={(jobId) => setJobDetailsJobId(jobId)}
          withdrawingId={withdrawingId}
          bookmarkingId={bookmarkingId}
        />

        <LoadMoreButton
          onClick={handleLoadMore}
          loading={loadingMore}
          hasMore={hasMore}
        />

        <CandidateJobDetailsModal
          isOpen={jobDetailsJobId !== null}
          jobId={jobDetailsJobId}
          onClose={() => setJobDetailsJobId(null)}
        />

        {noteModalOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]" dir="rtl">
              <h2 className="text-lg font-semibold">{t("noteModalTitle")}</h2>
              <p className="mt-2 text-sm text-slate-600">{t("noteModalSubtitle")}</p>
              <div className="mt-4 rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 text-sm text-slate-700 min-h-[120px]">
                {selectedNoteLoading ? (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-4 w-full rounded bg-slate-200" />
                    <div className="h-4 w-11/12 rounded bg-slate-200" />
                    <div className="h-4 w-10/12 rounded bg-slate-200" />
                    <div className="h-4 w-9/12 rounded bg-slate-200" />
                  </div>
                ) : (
                  selectedNote || t("noNoteProvided")
                )}
              </div>
              <div className="mt-6 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setNoteModalOpen(false);
                    setSelectedNote(null);
                    setSelectedNoteLoading(false);
                    setSelectedNoteApplicationId(null);
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer hover:bg-slate-50"
                >
                  {t("close")}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </CandidateDashboardShell>
  );
}
