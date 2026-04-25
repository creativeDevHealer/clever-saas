"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import LoadMoreButton from "../../components/LoadMoreButton";
import CandidateApplicationsGrid from "../components/CandidateApplicationsGrid";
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

type InviteCard = {
  id: string;
  jobId: string;
  note: string | null;
  createdAt: string;
  notRelevant: boolean;
  job: {
    id: string;
    title: string;
    company: string;
    status: string;
    employer: {
      companyName: string | null;
      companyAnonymous?: boolean | null;
    } | null;
  };
};

type Mode = "applied" | "invites";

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
  const [mode, setMode] = useState<Mode>("applied");
  const [invites, setInvites] = useState<InviteCard[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);
  const [togglingInviteJobId, setTogglingInviteJobId] = useState<string | null>(null);

  const fetchInvites = useCallback(async () => {
    setInvitesLoading(true);
    try {
      const res = await fetch("/api/candidate/invites", { cache: "no-store" });
      const payload = (await res.json().catch(() => null)) as
        | { invites?: InviteCard[] }
        | null;
      if (res.ok && payload?.invites) setInvites(payload.invites);
      else setInvites([]);
    } catch {
      setInvites([]);
    } finally {
      setInvitesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "invites") void fetchInvites();
  }, [mode, fetchInvites]);

  const toggleInviteNotRelevant = useCallback(
    async (jobId: string, nextValue: boolean) => {
      setTogglingInviteJobId(jobId);
      setInvites((prev) =>
        prev.map((inv) =>
          inv.jobId === jobId ? { ...inv, notRelevant: nextValue } : inv,
        ),
      );
      try {
        const res = await fetch("/api/candidate/jobs/not-relevant", {
          method: nextValue ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId }),
        });
        if (!res.ok) throw new Error("failed");
      } catch {
        setInvites((prev) =>
          prev.map((inv) =>
            inv.jobId === jobId ? { ...inv, notRelevant: !nextValue } : inv,
          ),
        );
      } finally {
        setTogglingInviteJobId(null);
      }
    },
    [],
  );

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
    <div className="space-y-4 px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8" dir="rtl">
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="text-right">
              <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">{t("title")}</h1>
              <p className="text-xs text-slate-600 sm:text-sm">{t("subtitle")}</p>
            </div>
            <div className="flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5" role="group" aria-label={t("modeToggleAria")}>
              <button
                type="button"
                aria-pressed={mode === "applied"}
                onClick={() => setMode("applied")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${mode === "applied" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                {t("modeApplied")}
              </button>
              <button
                type="button"
                aria-pressed={mode === "invites"}
                onClick={() => setMode("invites")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${mode === "invites" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                {t("modeInvites")}
                {invites.length > 0 ? (
                  <span className="ms-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2146f5] px-1 text-[10px] font-bold leading-none text-white">
                    {invites.length}
                  </span>
                ) : null}
              </button>
            </div>
          </div>
          {mode === "applied" ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 sm:w-auto sm:flex-1 sm:min-w-[220px]"
                placeholder={t("searchPlaceholder")}
              />
              <div className="flex items-center gap-2">
                <CandidateFilterSelect
                  value={statusFilter}
                  onChange={(value) => setStatusFilter(value as ApplicationStatus | "all")}
                  options={statusFilterOptions}
                  placeholder={t("filterAll")}
                  className="flex-1 sm:w-[180px] sm:flex-none"
                />
                <label className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600">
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
          ) : null}
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        {mode === "applied" ? (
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
        ) : null}

        {mode === "applied" ? (
          <LoadMoreButton
            onClick={handleLoadMore}
            loading={loadingMore}
            hasMore={hasMore}
          />
        ) : null}

        {mode === "invites" ? (
          invitesLoading ? (
            <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
              {t("invitesLoading")}
            </p>
          ) : invites.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center">
              <p className="text-base font-semibold text-slate-900">{t("invitesEmptyTitle")}</p>
              <p className="mt-1 text-sm text-slate-600">{t("invitesEmptyBody")}</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {invites.map((inv) => {
                const companyName = inv.job.employer?.companyAnonymous
                  ? t("anonymousEmployer")
                  : inv.job.employer?.companyName ?? inv.job.company;
                const disabled = inv.notRelevant;
                return (
                  <div
                    key={inv.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition ${inv.notRelevant ? "border-slate-200 opacity-75" : "border-slate-200"
                      }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{inv.job.title}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{companyName}</p>
                      </div>
                      {inv.notRelevant ? (
                        <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {t("inviteNotRelevantBadge")}
                        </span>
                      ) : null}
                    </div>

                    {inv.note ? (
                      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 line-clamp-4">
                        {inv.note}
                      </p>
                    ) : null}

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setJobDetailsJobId(inv.jobId)}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                      >
                        {t("inviteViewJob")}
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => setJobDetailsJobId(inv.jobId)}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-[#2146f5] px-3 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                      >
                        {t("inviteApply")}
                      </button>
                      <button
                        type="button"
                        disabled={togglingInviteJobId === inv.jobId}
                        onClick={() => void toggleInviteNotRelevant(inv.jobId, !inv.notRelevant)}
                        aria-pressed={inv.notRelevant}
                        className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-medium transition ${inv.notRelevant
                          ? "border-amber-300 bg-amber-50 text-amber-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                      >
                        {inv.notRelevant ? t("inviteMarkRelevant") : t("inviteMarkNotRelevant")}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : null}

        <CandidateJobDetailsModal
          isOpen={jobDetailsJobId !== null}
          jobId={jobDetailsJobId}
          onClose={() => setJobDetailsJobId(null)}
          onApplied={(appliedJobId) => {
            setInvites((prev) => prev.filter((inv) => inv.jobId !== appliedJobId));
            void fetchApplications(1, false);
          }}
          onNotRelevantChange={(changedJobId, nextValue) => {
            setInvites((prev) =>
              prev.map((inv) =>
                inv.jobId === changedJobId ? { ...inv, notRelevant: nextValue } : inv,
              ),
            );
          }}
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
  );
}
