"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Building, DocumentText, Star, Wallet } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { PROFILE_REQUIRED_GUIDE_HREF } from "@/app/dashboard/components/profile-nav";
import { translateCriterionValue } from "@/lib/matching-criteria-labels";

import LoadMoreButton from "../../components/LoadMoreButton";
import { useSession } from "../../components/SessionProvider";
import { peekCachedJson, primeCachedJson } from "../../components/use-cached-json";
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
  logoUrl: string | null;
  employerAnonymous?: boolean;
  description: string | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  languagesRequired: string | null;
  publishedAt: string | null;
  matchPercent: number;
  status: ApplicationStatus;
  updatedAt: string;
  bookmarked: boolean;
  invited: boolean;
  note: string | null;
};

type InviteCard = {
  id: string;
  jobId: string;
  note: string | null;
  createdAt: string;
  notRelevant: boolean;
  favorited: boolean;
  match: number;
  job: {
    id: string;
    title: string;
    description: string | null;
    baseSalary: number | null;
    averageTotalCompensation: number | null;
    languagesRequired: string | null;
    publishedAt: string | null;
    status: string;
    employer: {
      companyName: string | null;
      logoUrl: string | null;
      companyAnonymous?: boolean | null;
    } | null;
  };
};

type Mode = "applied" | "invites";

/** Client-cache shape for the first applications page (mapped rows, so the
 *  key includes the locale used for the date labels). */
type CachedApplications = { applications: JobApplication[]; hasMore: boolean };

const INVITES_URL = "/api/candidate/invites";
const applicationsFirstPageKey = (locale: string) =>
  `/api/candidate/applications?page=1&pageSize=${PAGE_SIZE}#${locale}`;

export default function CandidateJobsPage() {
  const t = useTranslations("candidateApplications");
  const tHome = useTranslations("candidateHome");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const locale = useLocale();
  const cacheUserId = useSession()?.user.id ?? null;
  // Revisit: seed both lists from the client cache so they render
  // immediately; the mount fetches then refresh them in the background.
  const [initialCache] = useState(() => ({
    applications: peekCachedJson<CachedApplications>(
      cacheUserId,
      applicationsFirstPageKey(locale),
    ),
    invites: peekCachedJson<InviteCard[]>(cacheUserId, INVITES_URL),
  }));
  // Cache key the current `applications` state belongs to (null until it
  // holds real data); local edits are written back under it.
  const applicationsCacheKeyRef = useRef<string | null>(
    initialCache.applications ? applicationsFirstPageKey(locale) : null,
  );
  const invitesLoadedRef = useRef(Boolean(initialCache.invites));
  const [applications, setApplications] = useState<JobApplication[]>(
    () => initialCache.applications?.applications ?? [],
  );
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(() => initialCache.applications?.hasMore ?? false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(() => !initialCache.applications);
  const [error, setError] = useState("");
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [bookmarkingId, setBookmarkingId] = useState<string | null>(null);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [selectedNoteLoading, setSelectedNoteLoading] = useState(false);
  const [selectedNoteApplicationId, setSelectedNoteApplicationId] = useState<string | null>(null);
  const [jobDetailsJobId, setJobDetailsJobId] = useState<string | null>(null);
  // Read initial tab from `?mode=invites|applied` so deep-links from
  // notification clicks land on the right tab. Fall back to "applied" so
  // direct visits behave as before.
  const searchParams = useSearchParams();
  const queryMode: Mode | null =
    searchParams?.get("mode") === "invites"
      ? "invites"
      : searchParams?.get("mode") === "applied"
        ? "applied"
        : null;
  const [mode, setMode] = useState<Mode>(queryMode ?? "applied");
  // Sync if the query changes after first mount (e.g. user clicks an INVITE
  // notification while already on this page).
  useEffect(() => {
    if (queryMode && queryMode !== mode) setMode(queryMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryMode]);
  const [invites, setInvites] = useState<InviteCard[]>(() => initialCache.invites ?? []);
  const [invitesLoading, setInvitesLoading] = useState(false);
  const [togglingInviteJobId, setTogglingInviteJobId] = useState<string | null>(null);
  const [inviteSearch, setInviteSearch] = useState("");
  const [inviteStarredOnly, setInviteStarredOnly] = useState(false);
  const [applyJobId, setApplyJobId] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState("");
  const [applySubmitting, setApplySubmitting] = useState(false);

  const fetchInvites = useCallback(async () => {
    // Cached invites are already on screen — refresh without a spinner.
    const hasCached = peekCachedJson<InviteCard[]>(cacheUserId, INVITES_URL) !== undefined;
    if (!hasCached) setInvitesLoading(true);
    try {
      const res = await fetch(INVITES_URL, { cache: "no-store" });
      const payload = (await res.json().catch(() => null)) as
        | { invites?: InviteCard[] }
        | null;
      if (res.ok && payload?.invites) {
        invitesLoadedRef.current = true;
        setInvites(payload.invites);
      } else setInvites([]);
    } catch {
      setInvites([]);
    } finally {
      setInvitesLoading(false);
    }
  }, [cacheUserId]);

  useEffect(() => {
    void fetchInvites();
  }, [fetchInvites]);

  // Deep-link from external places (e.g. WhatsApp outreach link) — opens
  // the job-details modal for the requested jobId, then strips the param
  // so the modal won't reopen after the user closes it.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("openJob");
    if (!requested) return;
    setJobDetailsJobId(requested);
    params.delete("openJob");
    const nextQuery = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
    );
  }, []);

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

  const openApplyModal = useCallback((jobId: string) => {
    setApplyJobId(jobId);
    setApplyNote("");
  }, []);

  const closeApplyModal = useCallback(() => {
    setApplyJobId(null);
    setApplyNote("");
  }, []);

  const toggleInviteFavorite = useCallback(async (jobId: string, nextValue: boolean) => {
    setTogglingInviteJobId(jobId);
    setInvites((prev) =>
      prev.map((inv) => (inv.jobId === jobId ? { ...inv, favorited: nextValue } : inv)),
    );
    try {
      const res = await fetch(
        `/api/candidate/favorites${nextValue ? "" : `?jobId=${encodeURIComponent(jobId)}`}`,
        {
          method: nextValue ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: nextValue ? JSON.stringify({ jobId }) : undefined,
        },
      );
      if (!res.ok) throw new Error("failed");
    } catch {
      setInvites((prev) =>
        prev.map((inv) => (inv.jobId === jobId ? { ...inv, favorited: !nextValue } : inv)),
      );
    } finally {
      setTogglingInviteJobId(null);
    }
  }, []);

  const fetchApplications = useCallback(async (pageNum: number, append: boolean) => {
    const firstPageKey = applicationsFirstPageKey(locale);
    const cached = append
      ? undefined
      : peekCachedJson<CachedApplications>(cacheUserId, firstPageKey);
    if (append) {
      setLoadingMore(true);
    } else if (cached) {
      // Seen before: show it now, refresh silently below.
      applicationsCacheKeyRef.current = firstPageKey;
      setApplications(cached.applications);
      setHasMore(cached.hasMore);
      setPage(1);
      setLoading(false);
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
          invited?: boolean;
          note: string | null;
          updatedAt: string;
          job: {
            id: string;
            title: string;
            description: string | null;
            baseSalary: number | null;
            averageTotalCompensation: number | null;
            languagesRequired: string | null;
            publishedAt: string | null;
          };
          employer: {
            name: string;
            logoUrl: string | null;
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
        logoUrl: application.employer.logoUrl,
        employerAnonymous: Boolean(application.employer.employerAnonymous),
        description: application.job.description,
        baseSalary: application.job.baseSalary,
        averageTotalCompensation: application.job.averageTotalCompensation,
        languagesRequired: application.job.languagesRequired,
        publishedAt: application.job.publishedAt,
        matchPercent: application.fitPercent,
        status: application.stage.toLowerCase() as ApplicationStatus,
        updatedAt: formatter.format(new Date(application.updatedAt)),
        bookmarked: application.bookmarked,
        invited: Boolean(application.invited),
        note: application.note,
      }));

      if (!append) applicationsCacheKeyRef.current = firstPageKey;
      setApplications((prev) => (append ? [...prev, ...mapped] : mapped));
      setHasMore(Boolean(payload.hasMore));
      setPage(pageNum);
    } catch {
      setError(t("errorNetwork"));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [locale, t, cacheUserId]);

  // Keep the client cache in step with the lists (including local edits
  // such as withdraw / bookmark / invite toggles) so a revisit doesn't
  // flash the pre-edit state. Only the first page is cached.
  useEffect(() => {
    const key = applicationsCacheKeyRef.current;
    if (!key) return;
    primeCachedJson(cacheUserId, key, {
      applications: applications.slice(0, PAGE_SIZE),
      hasMore: hasMore || applications.length > PAGE_SIZE,
    } satisfies CachedApplications);
  }, [applications, hasMore, cacheUserId]);
  useEffect(() => {
    if (!invitesLoadedRef.current) return;
    primeCachedJson(cacheUserId, INVITES_URL, invites);
  }, [invites, cacheUserId]);

  useEffect(() => {
    void fetchApplications(1, false);
  }, [fetchApplications]);

  const handleLoadMore = useCallback(() => {
    void fetchApplications(page + 1, true);
  }, [fetchApplications, page]);

  const submitApply = useCallback(async () => {
    if (!applyJobId || applySubmitting) return;
    setApplySubmitting(true);
    try {
      const res = await fetch(`/api/jobs/${applyJobId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: applyNote.trim() || null }),
      });
      if (res.status === 401) {
        window.location.href = "/";
        return;
      }
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as
          | { error?: string; code?: string }
          | null;
        if (payload?.code === "PROFILE_INCOMPLETE") {
          toast.warning(tCommon("profileIncompleteToast"), {
          action: { label: tCommon("profileIncompleteAction"), onClick: () => router.push(PROFILE_REQUIRED_GUIDE_HREF) },
        });
          return;
        }
        toast.error(payload?.error ?? tCommon("errorApply"));
        return;
      }
      toast.success(tCommon("applySuccess"));
      const appliedJobId = applyJobId;
      setApplyJobId(null);
      setApplyNote("");
      // The invite (if any) should disappear from the invites list, and
      // a new application row should appear in the applied list.
      setInvites((prev) => prev.filter((inv) => inv.jobId !== appliedJobId));
      void fetchApplications(1, false);
      // Close the job-details modal too if it was open for this job.
      setJobDetailsJobId((current) => (current === appliedJobId ? null : current));
    } catch {
      toast.error(tCommon("errorApply"));
    } finally {
      setApplySubmitting(false);
    }
  }, [applyJobId, applyNote, applySubmitting, fetchApplications, tCommon]);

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

  const visibleInvites = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase();
    return invites.filter((inv) => {
      if (inviteStarredOnly && !inv.favorited) return false;
      if (!q) return true;
      const company = inv.job.employer?.companyName ?? "";
      return `${inv.job.title} ${company}`.toLowerCase().includes(q);
    });
  }, [invites, inviteStarredOnly, inviteSearch]);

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
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <input
                value={inviteSearch}
                onChange={(event) => setInviteSearch(event.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 sm:w-auto sm:flex-1 sm:min-w-[220px]"
                placeholder={t("inviteSearchPlaceholder")}
              />
              <label className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={inviteStarredOnly}
                  onChange={(event) => setInviteStarredOnly(event.target.checked)}
                  className="h-4 w-4"
                />
                {t("starredOnly")}
              </label>
            </div>
          )}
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
          ) : visibleInvites.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center">
              <p className="text-base font-semibold text-slate-900">{t("inviteFilterEmptyTitle")}</p>
              <p className="mt-1 text-sm text-slate-600">{t("inviteFilterEmptyBody")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4" dir="rtl">
              {visibleInvites.map((inv) => (
                <InviteJobCard
                  key={inv.id}
                  invite={inv}
                  togglingInviteJobId={togglingInviteJobId}
                  onToggleFavorite={(jobId, nextValue) =>
                    void toggleInviteFavorite(jobId, nextValue)
                  }
                  onOpen={(jobId) => setJobDetailsJobId(jobId)}
                  onApply={openApplyModal}
                />
              ))}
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
          onApply={openApplyModal}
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

        {applyJobId ? (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <button
              className="absolute inset-0 cursor-default bg-[#0b102c]/55"
              type="button"
              onClick={() => {
                if (applySubmitting) return;
                closeApplyModal();
              }}
              aria-label={tHome("closeModal")}
            />
            <div
              className="relative z-10 w-full max-w-lg rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]"
              dir="rtl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex flex-col items-center text-center">
                <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#02A391]">
                  <DocumentText className="h-8 w-8 text-white" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900">{tHome("applyModalTitle")}</h2>
                <p className="mt-2 text-sm text-slate-600">{tHome("applyModalHint")}</p>
              </div>
              <textarea
                value={applyNote}
                onChange={(event) => setApplyNote(event.target.value)}
                className="mt-6 min-h-[140px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#2146f5] focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={tHome("applyModalPlaceholder")}
              />
              <div className="mt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeApplyModal}
                  disabled={applySubmitting}
                  className="rounded-xl border border-[#2146f5] bg-white px-6 py-2.5 text-sm font-semibold text-[#2146f5] transition-colors hover:bg-blue-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {tHome("cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => void submitApply()}
                  disabled={applySubmitting}
                  className="inline-flex min-w-[100px] items-center justify-center rounded-xl bg-[#2146f5] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1a3ae0] cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {applySubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    tHome("send")
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : null}
    </div>
  );
}

function formatPostedAt(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function parseLanguages(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

function formatSalary(amount: number | null, locale: string): string {
  if (amount == null) return "-";
  return new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-GB", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function InviteMatchProgressBar({ match, label }: { match: number; label: string }) {
  const matchPercent = Math.max(0, Math.min(100, match));
  let borderColor = "#02A391";
  if (matchPercent <= 33.33) borderColor = "#FF98BD";
  else if (matchPercent <= 66.66) borderColor = "#FFB561";

  return (
    <div className="mt-4 pt-4 border-t border-slate-200">
      <div className="relative h-2 w-full overflow-visible">
        <div
          className="absolute left-0 top-0 h-full bg-[#FF98BD] rounded-full"
          style={{ width: "calc(33.33% - 2px)" }}
        />
        <div
          className="absolute left-0 top-0 h-full bg-[#FFB561] rounded-full"
          style={{ left: "calc(33.33% + 2px)", width: "calc(33.33% - 4px)" }}
        />
        <div
          className="absolute left-0 top-0 h-full bg-[#02A391] rounded-full"
          style={{ left: "calc(66.66% + 2px)", width: "calc(33.34% - 2px)" }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-2 shadow-md transition-all duration-300 z-10"
          style={{ left: `calc(${matchPercent}% - 10px)`, borderColor }}
        />
      </div>
      <div className="mt-2 w-full text-right">
        <span className="text-sm font-semibold text-slate-900">{label}</span>
      </div>
    </div>
  );
}

function InviteJobCard({
  invite,
  togglingInviteJobId,
  onToggleFavorite,
  onOpen,
  onApply,
}: {
  invite: InviteCard;
  togglingInviteJobId: string | null;
  onToggleFavorite: (jobId: string, nextValue: boolean) => void;
  onOpen: (jobId: string) => void;
  onApply: (jobId: string) => void;
}) {
  const t = useTranslations("candidateApplications");
  const tg = useTranslations("candidateJobsGrid");
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();
  const isAnonymous = Boolean(invite.job.employer?.companyAnonymous);
  const companyName = isAnonymous
    ? t("anonymousEmployer")
    : invite.job.employer?.companyName ?? "-";
  const logoUrl = isAnonymous ? null : invite.job.employer?.logoUrl ?? null;
  const description = invite.job.description ?? null;
  const descriptionPreview = description
    ? description.length > 100
      ? `${description.substring(0, 100)}...`
      : description
    : null;
  const languages = parseLanguages(invite.job.languagesRequired);
  const matchPercent = Math.max(0, Math.min(100, invite.match ?? 0));
  const matchLabel = tg("matchPercent", { n: matchPercent });
  const isToggling = togglingInviteJobId === invite.jobId;

  const open = () => onOpen(invite.jobId);

  return (
    <div
      dir="rtl"
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
      className={`relative flex h-full min-w-0 cursor-pointer flex-col rounded-2xl border p-4 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_24px_48px_rgba(15,23,42,0.12)] sm:p-5 ${
        invite.notRelevant
          ? "border-amber-200 bg-amber-50/40 opacity-80 hover:border-amber-300"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      {invite.notRelevant ? (
        <span className="absolute right-3 top-3 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
          {t("inviteNotRelevantBadge")}
        </span>
      ) : null}

      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-1 flex-shrink-0">
          {!isAnonymous && logoUrl ? (
            <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-slate-200 flex-shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl}
                alt={companyName}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Crect fill='%23e9d5ff' width='48' height='48'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='10'%3ELogo%3C/text%3E%3C/svg%3E";
                }}
              />
            </div>
          ) : !isAnonymous ? (
            <div
              className="h-12 w-12 rounded-full bg-gradient-to-br from-[#EEF1FF] to-[#dfe5ff] border-2 border-[#dfe5ff] flex items-center justify-center flex-shrink-0 text-[#4f68ff]"
              role="img"
              aria-label={companyName || undefined}
            >
              <Building className="h-5 w-5" aria-hidden />
            </div>
          ) : (
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-slate-200 bg-slate-100 text-slate-400"
              aria-label={companyName}
              role="img"
            >
              <Building className="h-5 w-5" aria-hidden />
            </div>
          )}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite(invite.jobId, !invite.favorited);
            }}
            disabled={isToggling}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={invite.favorited ? tg("favoriteRemoveTitle") : tg("favoriteAddTitle")}
            aria-pressed={invite.favorited}
          >
            <Star
              className={`h-4 w-4 ${
                invite.favorited
                  ? "fill-[#F5B942] text-[#F5B942]"
                  : "text-slate-500"
              }`}
            />
          </button>
        </div>
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-2 w-2 rounded-full bg-teal-500 flex-shrink-0" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs text-slate-600">
              {tg("publicationDate")} {formatPostedAt(invite.job.publishedAt)}
            </span>
          </div>
        </div>
      </div>

      <p className="mb-2 text-xs text-slate-500">{companyName}</p>

      <h3
        className="mb-3 min-w-0 truncate text-base font-semibold text-slate-900"
        title={invite.job.title}
      >
        {invite.job.title}
      </h3>

      {descriptionPreview ? (
        <p className="mb-4 min-h-[3.75rem] text-sm text-slate-600 line-clamp-3">{descriptionPreview}</p>
      ) : null}

      {invite.note ? (
        <p className="mb-4 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs leading-relaxed text-slate-600 line-clamp-4">
          {invite.note}
        </p>
      ) : null}

      <div className="border-t border-slate-200 my-4" />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4">
        {invite.job.averageTotalCompensation != null && (
          <div className="flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-slate-500 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">{tg("averageSalary")}</p>
              <p className="text-sm font-semibold text-slate-900">
                {formatSalary(invite.job.averageTotalCompensation, locale)}
              </p>
            </div>
          </div>
        )}
        {invite.job.baseSalary != null && (
          <div className="flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-slate-500 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">{tg("baseSalary")}</p>
              <p className="text-sm font-semibold text-slate-900">
                {formatSalary(invite.job.baseSalary, locale)}
              </p>
            </div>
          </div>
        )}
      </div>

      {languages.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-4">
          {languages.slice(0, 3).map((lang, index) => (
            <span
              key={index}
              className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700"
            >
              {translateCriterionValue(tm, "language", lang)}
            </span>
          ))}
          {languages.length > 3 && (
            <span className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
              +{languages.length - 3}
            </span>
          )}
        </div>
      )}

      <InviteMatchProgressBar match={matchPercent} label={matchLabel} />

      <div className="mt-auto w-full pt-4">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onApply(invite.jobId);
          }}
          disabled={invite.notRelevant}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2146f5]/40 bg-white px-4 py-2.5 text-sm font-semibold text-[#2146f5] transition-colors hover:border-[#2146f5] hover:bg-blue-50/80 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
        >
          <DocumentText className="h-4 w-4 shrink-0" />
          {tg("applyJob")}
        </button>
      </div>
    </div>
  );
}
