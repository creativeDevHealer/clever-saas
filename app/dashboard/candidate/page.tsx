"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { DocumentText, SearchNormal, Setting4, TickCircle } from "@/lib/iconsax";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { PROFILE_REQUIRED_GUIDE_HREF } from "@/app/dashboard/components/profile-nav";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

import CandidateJobDetailsModal from "./components/CandidateJobDetailsModal";
import CandidateJobsGrid, { type RecommendedJob } from "./components/CandidateJobsGrid";
import CandidateFilterSelect from "./components/CandidateFilterSelect";
import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
} from "@/lib/matching-criteria";
import { translateCriterionList, translateCriterionValue } from "@/lib/matching-criteria-labels";
import { isCandidateMandatoryCoreComplete } from "@/lib/job-posting";
import { useSession } from "../components/SessionProvider";
import { peekCachedJson, primeCachedJson } from "../components/use-cached-json";

/** Client-cache shape for a loaded jobs list (keyed by URL + locale, since
 *  the mapped rows contain translated labels). */
type CachedJobsList = {
  jobs: RecommendedJob[];
  previewMode: boolean;
  previewTotalLive: number;
};

// The URL `fetchJobs` builds when no filter is set.
const DEFAULT_JOBS_URL = "/api/jobs?";

export default function CandidateDashboardPage() {
  const t = useTranslations("candidateHome");
  const tc = useTranslations("common");
  const router = useRouter();
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();
  const cacheUserId = useSession()?.user.id ?? null;
  // Revisit: seed the default recommended list from the client cache so it
  // renders immediately; the mount fetch then refreshes it in the
  // background.
  const [initialJobsCache] = useState(() =>
    peekCachedJson<CachedJobsList>(cacheUserId, `${DEFAULT_JOBS_URL}#${locale}`),
  );
  // Cache key the current `jobs` / `freeJobs` state belongs to; local edits
  // (apply, favourite, not-relevant) are written back under it.
  const jobsCacheKeyRef = useRef<string | null>(
    initialJobsCache ? `${DEFAULT_JOBS_URL}#${locale}` : null,
  );
  const freeJobsCacheKeyRef = useRef<string | null>(null);
  // Latest-request guards so a slow, superseded response can't overwrite
  // newer results.
  const jobsRequestRef = useRef(0);
  const freeJobsRequestRef = useRef(0);
  const [jobs, setJobs] = useState<RecommendedJob[]>(() => initialJobsCache?.jobs ?? []);
  const [freeJobs, setFreeJobs] = useState<RecommendedJob[]>([]);
  const [tab, setTab] = useState<"recommended" | "free">("recommended");
  const [query, setQuery] = useState("");
  const [salesInteractionFormatFilter, setSalesInteractionFormatFilter] = useState("all");
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState("all");
  const [jobRegionFilter, setJobRegionFilter] = useState("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [employmentScopeFilter, setEmploymentScopeFilter] = useState("all");
  const [leadOriginFilter, setLeadOriginFilter] = useState("all");
  const [requiredExperienceFilter, setRequiredExperienceFilter] = useState("all");
  const [customerTypeFilter, setCustomerTypeFilter] = useState("all");
  const [minSalaryFilter, setMinSalaryFilter] = useState("");
  const [maxSalaryFilter, setMaxSalaryFilter] = useState("");
  const [assessmentScores, setAssessmentScores] = useState<
    Array<{ name: string; score: number; average: number }>
  >([]);
  const [loading, setLoading] = useState(() => !initialJobsCache);
  const [freeLoading, setFreeLoading] = useState(false);
  const [error, setError] = useState("");
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [reportingJobId, setReportingJobId] = useState<string | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyNote, setApplyNote] = useState("");
  const [jobToApply, setJobToApply] = useState<string | null>(null);
  const [favoritedJobIds, setFavoritedJobIds] = useState<Set<string>>(new Set());
  const [favoritingJobId, setFavoritingJobId] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortValue, setSortValue] = useState<"newest" | "match" | "az">("match");
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [jobDetailsModalOpen, setJobDetailsModalOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  // Deep-link `?openJob=<id>` from notification clicks (and elsewhere) opens
  // the job-details modal for that specific job.
  const searchParams = useSearchParams();
  useEffect(() => {
    const jobIdFromUrl = searchParams?.get("openJob");
    if (jobIdFromUrl) {
      setSelectedJobId(jobIdFromUrl);
      setJobDetailsModalOpen(true);
    }
  }, [searchParams]);
  const [applyModalVisible, setApplyModalVisible] = useState(false);
  const [applyModalShouldRender, setApplyModalShouldRender] = useState(false);
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [showProfileCompletionPrompt, setShowProfileCompletionPrompt] = useState(false);
  // Server-decided: while the candidate's mandatory profile criteria are
  // incomplete, /api/jobs returns a locked preview list (no match scores).
  const [previewMode, setPreviewMode] = useState(() => initialJobsCache?.previewMode ?? false);
  const [previewTotalLive, setPreviewTotalLive] = useState(
    () => initialJobsCache?.previewTotalLive ?? 0,
  );
  const jobChannelRef = useRef<RealtimeChannel | null>(null);

  const visibleJobs = useMemo(() => {
    const list = favoritesOnly ? jobs.filter((job) => job.favorited) : jobs;
    if (sortValue === "az") {
      return [...list].sort((a, b) =>
        (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" }),
      );
    }
    if (sortValue === "match") {
      // Preview jobs carry no score; keep the server's relevance order.
      if (previewMode) return list;
      return [...list].sort((a, b) => {
        const diff = (b.match ?? 0) - (a.match ?? 0);
        if (diff !== 0) return diff;
        const aTs = a.postedAt ? new Date(a.postedAt).getTime() : 0;
        const bTs = b.postedAt ? new Date(b.postedAt).getTime() : 0;
        return bTs - aTs;
      });
    }
    return [...list].sort((a, b) => {
      const aTs = a.postedAt ? new Date(a.postedAt).getTime() : 0;
      const bTs = b.postedAt ? new Date(b.postedAt).getTime() : 0;
      return bTs - aTs;
    });
  }, [jobs, favoritesOnly, sortValue, previewMode]);

  const visibleFreeJobs = useMemo(() => {
    const list = favoritesOnly ? freeJobs.filter((job) => job.favorited) : freeJobs;
    if (sortValue === "az") {
      return [...list].sort((a, b) =>
        (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" }),
      );
    }
    if (sortValue === "match") {
      return [...list].sort((a, b) => {
        const diff = (b.match ?? 0) - (a.match ?? 0);
        if (diff !== 0) return diff;
        const aTs = a.postedAt ? new Date(a.postedAt).getTime() : 0;
        const bTs = b.postedAt ? new Date(b.postedAt).getTime() : 0;
        return bTs - aTs;
      });
    }
    return [...list].sort((a, b) => {
      const aTs = a.postedAt ? new Date(a.postedAt).getTime() : 0;
      const bTs = b.postedAt ? new Date(b.postedAt).getTime() : 0;
      return bTs - aTs;
    });
  }, [freeJobs, favoritesOnly, sortValue]);

  const formatSalesInteractionFormat = useCallback(
    (value: string | null | undefined) => translateCriterionList(tm, "salesFormat", value) || "-",
    [tm],
  );

  const formatEmployment = useCallback(
    (employmentType: string | null | undefined, employmentScope: string | null | undefined) => {
      const parts: string[] = [];
      if (employmentType) parts.push(translateCriterionValue(tm, "employmentType", employmentType));
      if (employmentScope) parts.push(translateCriterionValue(tm, "employmentScope", employmentScope));
      return parts.length > 0 ? parts.join(" / ") : "-";
    },
    [tm],
  );

  const fetchJobs = useCallback(async () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (salesInteractionFormatFilter !== "all") params.set("salesInteractionFormat", salesInteractionFormatFilter);
    if (employmentTypeFilter !== "all") params.set("employmentType", employmentTypeFilter);
    if (jobRegionFilter !== "all") params.set("jobRegion", jobRegionFilter);
    if (languageFilter !== "all") params.set("languagesRequired", languageFilter);
    if (employmentScopeFilter !== "all") params.set("employmentScope", employmentScopeFilter);
    if (leadOriginFilter !== "all") params.set("leadOrigin", leadOriginFilter);
    if (requiredExperienceFilter !== "all") params.set("requiredExperience", requiredExperienceFilter);
    if (customerTypeFilter !== "all") params.set("customerTypes", customerTypeFilter);
    if (minSalaryFilter.trim()) params.set("minSalary", minSalaryFilter.trim());
    if (maxSalaryFilter.trim()) params.set("maxSalary", maxSalaryFilter.trim());
    const jobsUrl = `/api/jobs?${params.toString()}`;
    const requestId = ++jobsRequestRef.current;
    const cacheKey = `${jobsUrl}#${locale}`;
    const cached = peekCachedJson<CachedJobsList>(cacheUserId, cacheKey);
    if (cached) {
      // Seen before: show it now, refresh silently below.
      jobsCacheKeyRef.current = cacheKey;
      setPreviewMode(cached.previewMode);
      setPreviewTotalLive(cached.previewTotalLive);
      setJobs(cached.jobs);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const [jobsResponse] = await Promise.all([
        fetch(jobsUrl, { cache: "no-store" }),
      ]);
      if (requestId !== jobsRequestRef.current) return;
      const payload = (await jobsResponse.json()) as {
        error?: string;
        preview?: boolean;
        totalLive?: number;
        jobs?: Array<{
          id: string;
          employerName: string;
          title: string;
          iconUrl?: string | null;
          description?: string | null;
          salesInteractionFormat?: string | null;
          employmentType?: string | null;
          employmentScope?: string | null;
          baseSalary?: number | null;
          averageTotalCompensation?: number | null;
          languagesRequired?: string | null;
          jobRegion?: string | null;
          workLocation?: string | null;
          scorePercent?: number;
          publishedAt?: string | null;
          expiresAt?: string | null;
          adDuration?: number | null;
          applied: boolean;
          anonymousEmployer?: boolean;
          notRelevant?: boolean;
        }>;
      };

      if (jobsResponse.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!jobsResponse.ok || !payload.jobs) {
        setError(payload.error ?? tc("errorLoadJobs"));
        return;
      }

      // const favoriteResponse = await fetch("/api/candidate/favorites", {
      //   cache: "no-store",
      // });
      // const favoritePayload = (await favoriteResponse.json()) as {
      //   error?: string;
      //   jobIds?: string[];
      // };
      // const favoriteIds = new Set(favoritePayload.jobIds ?? []);

      const isPreview = payload.preview === true;
      const mappedJobs = payload.jobs
        .map((job) => ({
          id: job.id,
          company: job.employerName,
          title: job.title,
          iconUrl: job.iconUrl ?? null,
          anonymousEmployer: Boolean(job.anonymousEmployer),
          description: job.description ?? null,
          agentType: formatSalesInteractionFormat(job.salesInteractionFormat),
          employment: formatEmployment(job.employmentType, job.employmentScope),
          baseSalary: job.baseSalary ?? null,
          averageTotalCompensation: job.averageTotalCompensation ?? null,
          languagesRequired: job.languagesRequired ?? null,
          location: [job.workLocation, job.jobRegion].filter(Boolean).join(", ") || "-",
          match: job.scorePercent ?? 0,
          postedAt: job.publishedAt ?? null,
          expiresAt: job.expiresAt ?? null,
          adDuration: job.adDuration ?? null,
          applied: job.applied,
          notRelevant: Boolean(job.notRelevant),
          // favorited: favoriteIds.has(job.id),
        }))
        .sort((a, b) => {
          // Preview order is the server's relevance ranking — keep it.
          if (isPreview) return 0;
          const nr = (a.notRelevant ? 1 : 0) - (b.notRelevant ? 1 : 0);
          if (nr !== 0) return nr;
          return b.match - a.match;
        });

      jobsCacheKeyRef.current = cacheKey;
      setPreviewMode(isPreview);
      setPreviewTotalLive(isPreview ? payload.totalLive ?? mappedJobs.length : 0);
      setJobs(mappedJobs);
    } catch {
      if (requestId !== jobsRequestRef.current) return;
      setError(tc("errorNetwork"));
    } finally {
      if (requestId === jobsRequestRef.current) setLoading(false);
    }
  }, [
    tc,
    locale,
    cacheUserId,
    formatEmployment,
    formatSalesInteractionFormat,
    salesInteractionFormatFilter,
    employmentTypeFilter,
    jobRegionFilter,
    languageFilter,
    employmentScopeFilter,
    leadOriginFilter,
    requiredExperienceFilter,
    customerTypeFilter,
    maxSalaryFilter,
    minSalaryFilter,
    query,
  ]);

  const fetchFreeJobs = useCallback(async () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (salesInteractionFormatFilter !== "all") params.set("salesInteractionFormat", salesInteractionFormatFilter);
    if (employmentTypeFilter !== "all") params.set("employmentType", employmentTypeFilter);
    if (jobRegionFilter !== "all") params.set("jobRegion", jobRegionFilter);
    if (languageFilter !== "all") params.set("languagesRequired", languageFilter);
    if (employmentScopeFilter !== "all") params.set("employmentScope", employmentScopeFilter);
    if (leadOriginFilter !== "all") params.set("leadOrigin", leadOriginFilter);
    if (requiredExperienceFilter !== "all") params.set("requiredExperience", requiredExperienceFilter);
    if (customerTypeFilter !== "all") params.set("customerTypes", customerTypeFilter);
    if (minSalaryFilter.trim()) params.set("minSalary", minSalaryFilter.trim());
    if (maxSalaryFilter.trim()) params.set("maxSalary", maxSalaryFilter.trim());
    const freeJobsUrl = `/api/jobs/free?${params.toString()}`;
    const requestId = ++freeJobsRequestRef.current;
    const cacheKey = `${freeJobsUrl}#${locale}`;
    const cached = peekCachedJson<CachedJobsList>(cacheUserId, cacheKey);
    if (cached) {
      freeJobsCacheKeyRef.current = cacheKey;
      setFreeJobs(cached.jobs);
      setFreeLoading(false);
    } else {
      setFreeLoading(true);
    }
    setError("");

    try {
      const response = await fetch(freeJobsUrl, { cache: "no-store" });
      if (requestId !== freeJobsRequestRef.current) return;
      const payload = (await response.json()) as {
        error?: string;
        jobs?: Array<{
          id: string;
          employerName: string;
          title: string;
          iconUrl?: string | null;
          description?: string | null;
          salesInteractionFormat?: string | null;
          employmentType?: string | null;
          employmentScope?: string | null;
          baseSalary?: number | null;
          averageTotalCompensation?: number | null;
          languagesRequired?: string | null;
          jobRegion?: string | null;
          workLocation?: string | null;
          publishedAt?: string | null;
          expiresAt?: string | null;
          adDuration?: number | null;
          applied: boolean;
          anonymousEmployer?: boolean;
          scorePercent?: number;
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.jobs) {
        setError(payload.error ?? tc("errorLoadJobs"));
        return;
      }

      const mapped = payload.jobs.map((job) => ({
        id: job.id,
        company: job.employerName,
        title: job.title,
        iconUrl: job.iconUrl ?? null,
        anonymousEmployer: Boolean(job.anonymousEmployer),
        description: job.description ?? null,
        agentType: formatSalesInteractionFormat(job.salesInteractionFormat),
        employment: formatEmployment(job.employmentType, job.employmentScope),
        baseSalary: job.baseSalary ?? null,
        averageTotalCompensation: job.averageTotalCompensation ?? null,
        languagesRequired: job.languagesRequired ?? null,
        location: [job.workLocation, job.jobRegion].filter(Boolean).join(", ") || "-",
        match: job.scorePercent ?? 0,
        postedAt: job.publishedAt ?? null,
        expiresAt: job.expiresAt ?? null,
        adDuration: job.adDuration ?? null,
        applied: job.applied,
      }));

      freeJobsCacheKeyRef.current = cacheKey;
      setFreeJobs(mapped);
    } catch {
      if (requestId !== freeJobsRequestRef.current) return;
      setError(tc("errorNetwork"));
    } finally {
      if (requestId === freeJobsRequestRef.current) setFreeLoading(false);
    }
  }, [
    tc,
    locale,
    cacheUserId,
    formatEmployment,
    formatSalesInteractionFormat,
    salesInteractionFormatFilter,
    employmentTypeFilter,
    jobRegionFilter,
    languageFilter,
    employmentScopeFilter,
    leadOriginFilter,
    requiredExperienceFilter,
    customerTypeFilter,
    maxSalaryFilter,
    minSalaryFilter,
    query,
  ]);

  useEffect(() => {
    if (tab === "recommended") {
      void fetchJobs();
    } else {
      void fetchFreeJobs();
    }
  }, [fetchJobs, fetchFreeJobs, tab]);

  // Keep the client cache in step with local edits (apply, favourite,
  // not-relevant) so a revisit doesn't flash the pre-edit state.
  useEffect(() => {
    const key = jobsCacheKeyRef.current;
    if (!key) return;
    primeCachedJson(cacheUserId, key, {
      jobs,
      previewMode,
      previewTotalLive,
    } satisfies CachedJobsList);
  }, [jobs, previewMode, previewTotalLive, cacheUserId]);
  useEffect(() => {
    const key = freeJobsCacheKeyRef.current;
    if (!key) return;
    primeCachedJson(cacheUserId, key, {
      jobs: freeJobs,
      previewMode: false,
      previewTotalLive: 0,
    } satisfies CachedJobsList);
  }, [freeJobs, cacheUserId]);

  const session = useSession();

  useEffect(() => {
    if (!session) return;
    const candidate = session.candidate as
      | {
          id?: string;
          jobRegion?: string | null;
          agentType?: string | null;
          employmentScope?: string | null;
          employmentType?: string | null;
          languages?: string | null;
          leadTypes?: string | null;
          baseSalaryExpectation?: number | null;
          totalSalaryExpectation?: number | null;
        }
      | null;
    if (candidate?.id) setCandidateId(candidate.id);
    // Banner copy talks about "mandatory matching criteria", so check only
    // fields that actually feed matching. Residence city, availability, and
    // benefits/perks are nice-to-haves and must not trigger this prompt.
    const mandatoryComplete = isCandidateMandatoryCoreComplete({
      jobRegion: candidate?.jobRegion ?? null,
      salesInteractionFormat: candidate?.agentType ?? null,
      employmentScope: candidate?.employmentScope ?? null,
      languagesRequired: candidate?.languages ?? null,
      employmentType: candidate?.employmentType ?? null,
      leadOrigin: candidate?.leadTypes ?? null,
      baseSalary: candidate?.baseSalaryExpectation ?? null,
      averageTotalCompensation: candidate?.totalSalaryExpectation ?? null,
    });
    setShowProfileCompletionPrompt(!mandatoryComplete);
  }, [session]);

  useEffect(() => {
    if (!candidateId) return;

    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`candidate-jobs:${candidateId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "CandidateJobMatch",
          filter: `candidateId=eq.${candidateId}`,
        },
        async (payload: any) => {
          if (!payload.new) {
            return;
          }

          const match = payload.new as {
            id: string;
            candidateId: string;
            jobId: string;
            scorePercent: number;
          };

          if (match.candidateId !== candidateId) {
            return;
          }

          try {
            const jobResponse = await fetch(`/api/jobs/${match.jobId}`, {
              cache: "no-store",
            });

            if (!jobResponse.ok) {
              return;
            }

            const jobPayload = (await jobResponse.json()) as {
              error?: string;
              job?: {
                id: string;
                title: string;
                employer?: {
                  companyName?: string | null;
                  logoUrl?: string | null;
                };
                salesInteractionFormat?: string | null;
                employmentType?: string | null;
                employmentScope?: string | null;
                baseSalary?: number | null;
                averageTotalCompensation?: number | null;
                languagesRequired?: string | null;
                jobRegion?: string | null;
                workLocation?: string | null;
                publishedAt?: string | null;
                status?: string;
              };
            };

            if (!jobPayload.job || jobPayload.job.status !== "LIVE") {
              return;
            }

            const job = jobPayload.job;

            toast.info(tc("newJobPublished"), {
              duration: 5000,
            });
          } catch (error) {
            console.error("Error fetching new job:", error);
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "JobPosting",
          filter: "status=eq.LIVE",
        },
        async (payload: any) => {
          if (!payload.new || !payload.old) {
            return;
          }

          const oldJob = payload.old as { status: string };
          const newJob = payload.new as {
            id: string;
            status: string;
            publishedAt: string | null;
          };

          if (oldJob.status === "LIVE" || newJob.status !== "LIVE") {
            return;
          }

          try {
            const jobsResponse = await fetch("/api/jobs", {
              cache: "no-store",
            });

            if (!jobsResponse.ok) {
              return;
            }

            const jobsPayload = (await jobsResponse.json()) as {
              error?: string;
              jobs?: Array<{
                id: string;
                employerName: string;
                title: string;
                iconUrl?: string | null;
                description?: string | null;
                salesInteractionFormat?: string | null;
                employmentType?: string | null;
                employmentScope?: string | null;
                baseSalary?: number | null;
                averageTotalCompensation?: number | null;
                languagesRequired?: string | null;
                jobRegion?: string | null;
                workLocation?: string | null;
                publishedAt?: string | null;
                scorePercent: number;
                applied: boolean;
                anonymousEmployer?: boolean;
              }>;
            };

            if (!jobsPayload.jobs) {
              return;
            }

            const matchingJob = jobsPayload.jobs.find((j) => j.id === newJob.id);
            if (!matchingJob) {
              return;
            }

            toast.info(tc("newJobPublished"), {
              duration: 5000,
            });
          } catch (error) {
            console.error("Error fetching new job:", error);
          }
        },
      )
      .subscribe();

    jobChannelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [candidateId, tc]);

  useEffect(() => {
    if (applyModalOpen) {
      setApplyModalShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setApplyModalVisible(true);
        });
      });
    } else {
      setApplyModalVisible(false);
      const timer = setTimeout(() => {
        setApplyModalShouldRender(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [applyModalOpen]);

  const appliedCount = useMemo(
    () => jobs.filter((job) => job.applied).length,
    [jobs],
  );

  const sortOptions = useMemo(
    () => [
      { value: "newest" as const, label: t("sortMostRecent") },
      ...(tab === "recommended" ? [{ value: "match" as const, label: t("sortBestMatch") }] : []),
      { value: "az" as const, label: t("sortAz") },
    ],
    [t, tab],
  );

  const filterOptionsSalesFormat = useMemo(
    () => [
      { value: "all", label: t("filterAllInteraction") },
      ...SALES_INTERACTION_FORMAT_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`salesFormat.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const filterOptionsEmploymentType = useMemo(
    () => [
      { value: "all", label: t("filterAllEmploymentTypes") },
      ...EMPLOYMENT_TYPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`employmentType.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const filterOptionsJobRegion = useMemo(
    () => [
      { value: "all", label: t("filterAllRegions") },
      ...JOB_REGION_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`jobRegion.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const filterOptionsLanguage = useMemo(
    () => [
      { value: "all", label: t("filterAllLanguages") },
      ...LANGUAGE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`language.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const filterOptionsEmploymentScope = useMemo(
    () => [
      { value: "all", label: t("filterAllScopes") },
      ...EMPLOYMENT_SCOPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`employmentScope.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const filterOptionsLeadOrigin = useMemo(
    () => [
      { value: "all", label: t("filterAllLeadOrigins") },
      ...LEAD_ORIGIN_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`leadOrigin.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const filterOptionsRequiredExperience = useMemo(
    () => [
      { value: "all", label: t("filterAllExperience") },
      ...REQUIRED_EXPERIENCE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`requiredExperience.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const filterOptionsCustomerType = useMemo(
    () => [
      { value: "all", label: t("filterAllCustomerTypes") },
      ...CUSTOMER_TYPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`customerType.${o.value}` as never),
      })),
    ],
    [t, tm],
  );

  const openApplyModal = (id: string) => {
    if (showProfileCompletionPrompt) {
      toast.warning(tc("profileIncompleteToast"), {
          action: { label: tc("profileIncompleteAction"), onClick: () => router.push(PROFILE_REQUIRED_GUIDE_HREF) },
        });
    } else {
      setJobToApply(id);
      setApplyNote("");
      setApplyModalOpen(true);
    }
  };

  const applyToJob = async () => {
    if (!jobToApply || applyingJobId) {
      return;
    }

    setApplyingJobId(jobToApply);
    setError("");

    try {
      const response = await fetch(`/api/jobs/${jobToApply}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: applyNote.trim() || null }),
      });

      const payload = (await response.json()) as { error?: string; code?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        if (payload.code === "PROFILE_INCOMPLETE") {
          toast.warning(tc("profileIncompleteToast"), {
          action: { label: tc("profileIncompleteAction"), onClick: () => router.push(PROFILE_REQUIRED_GUIDE_HREF) },
        });
          return;
        }
        toast.error(payload.error ?? tc("errorApply"));
        return;
      }

      setJobs((prev) =>
        prev.map((job) =>
          job.id === jobToApply ? { ...job, applied: true } : job,
        ),
      );

      setApplyModalOpen(false);
      setJobToApply(null);
      setApplyNote("");
      toast.success(tc("applySuccess"));
    } catch {
      toast.error(tc("errorNetworkGeneric"));
    } finally {
      setApplyingJobId(null);
    }
  };

  const viewJobDetails = (id: string) => {
    setSelectedJobId(id);
    setJobDetailsModalOpen(true);
  };

  const toggleFavorite = async (id: string) => {
    if (favoritingJobId) {
      return;
    }

    const isFavorited = favoritedJobIds.has(id);
    setFavoritingJobId(id);

    try {
      const response = isFavorited
        ? await fetch(`/api/candidate/favorites?jobId=${id}`, {
          method: "DELETE",
        })
        : await fetch("/api/candidate/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: id }),
        });

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        toast.error(tc("errorFavorite"));
        return;
      }

      setFavoritedJobIds((prev) => {
        const next = new Set(prev);
        if (isFavorited) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });

      setJobs((prev) =>
        prev.map((job) =>
          job.id === id ? { ...job, favorited: !isFavorited } : job,
        ),
      );
    } catch {
      toast.error(tc("errorNetworkGeneric"));
    } finally {
      setFavoritingJobId(null);
    }
  };

  const reportJob = async (id: string) => {
    if (reportingJobId) {
      return;
    }

    const reason = window.prompt(tc("promptReportWhy"));
    if (!reason) {
      return;
    }

    const details = window.prompt(tc("promptReportDetails")) || null;

    setReportingJobId(id);
    setError("");

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "JOB",
          targetId: id,
          reason,
          details,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? tc("errorReport"));
        return;
      }

      window.alert(tc("reportThanks"));
    } catch {
      setError(tc("errorNetworkGeneric"));
    } finally {
      setReportingJobId(null);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-4 h-full px-3 py-3 text-slate-900 sm:gap-6 sm:px-6 sm:py-6 md:px-8 md:py-8">
        <div className="flex-shrink-0 space-y-6">
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-right">
              <h1 className="text-xl font-semibold text-slate-900">{t("title")}</h1>
              <p className="text-sm text-slate-600">
                {tab === "recommended" ? t("subtitleRecommended") : t("subtitleFree")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setTab("recommended")}
                  className={`h-9 rounded-xl px-4 text-sm font-semibold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 ${tab === "recommended"
                    ? "bg-slate-700 text-white shadow"
                    : "text-slate-700 hover:bg-slate-50"
                    }`}
                >
                  {t("tabMatched")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("free");
                    setSortValue((v) => (v === "match" ? "newest" : v));
                  }}
                  className={`h-9 rounded-xl px-4 text-sm font-semibold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 ${tab === "free"
                    ? "bg-slate-700 text-white shadow"
                    : "text-slate-700 hover:bg-slate-50"
                    }`}
                >
                  {t("tabFree")}
                </button>
              </div>
            </div>
          </section>

          {/* Compact inline counters: label - value on one line, both
              mobile and desktop. Same pattern as the employer dashboard
              so the two sides feel consistent. */}
          <section className="flex flex-wrap items-center gap-2" dir="rtl">
            <div className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">
              <span className="font-medium text-slate-600">{t("statsMatched")}</span>
              <span className="mx-1 text-slate-400">-</span>
              <span className="font-semibold text-slate-900">
                {previewMode ? previewTotalLive : jobs.length}
              </span>
            </div>
            <div className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">
              <span className="font-medium text-slate-600">{t("statsHigh")}</span>
              <span className="mx-1 text-slate-400">-</span>
              <span className="font-semibold text-slate-900">
                {previewMode ? 0 : jobs.filter((job) => job.match >= 70).length}
              </span>
            </div>
            <div className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">
              <span className="font-medium text-slate-600">{t("statsApplied")}</span>
              <span className="mx-1 text-slate-400">-</span>
              <span className="font-semibold text-slate-900">{appliedCount}</span>
            </div>
          </section>

          {(() => {
            const activeAdvancedCount =
              (salesInteractionFormatFilter !== "all" ? 1 : 0) +
              (employmentTypeFilter !== "all" ? 1 : 0) +
              (jobRegionFilter !== "all" ? 1 : 0) +
              (languageFilter !== "all" ? 1 : 0) +
              (employmentScopeFilter !== "all" ? 1 : 0) +
              (leadOriginFilter !== "all" ? 1 : 0) +
              (requiredExperienceFilter !== "all" ? 1 : 0) +
              (customerTypeFilter !== "all" ? 1 : 0) +
              (minSalaryFilter.trim() ? 1 : 0) +
              (maxSalaryFilter.trim() ? 1 : 0);
            const clearAdvanced = () => {
              setSalesInteractionFormatFilter("all");
              setEmploymentTypeFilter("all");
              setJobRegionFilter("all");
              setLanguageFilter("all");
              setEmploymentScopeFilter("all");
              setLeadOriginFilter("all");
              setRequiredExperienceFilter("all");
              setCustomerTypeFilter("all");
              setMinSalaryFilter("");
              setMaxSalaryFilter("");
            };
            return (
              <section className="rounded-xl border border-slate-200 bg-white p-2 sm:p-3">
                <div className="flex items-center gap-2 sm:flex-wrap">
                  <div className="relative flex-1 sm:min-w-[220px]">
                    <SearchNormal className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 end-3" aria-hidden />
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={t("searchPlaceholder")}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white ps-3 pe-9 text-base text-slate-700 placeholder:text-slate-400 sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </div>
                  <div className="hidden w-[180px] sm:block">
                    <CandidateFilterSelect
                      size="compact"
                      value={sortValue}
                      options={sortOptions}
                      placeholder={t("sortPlaceholder")}
                      onChange={(value) => setSortValue(value as typeof sortValue)}
                    />
                  </div>
                  <label className="hidden h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 sm:inline-flex">
                    <input
                      type="checkbox"
                      checked={favoritesOnly}
                      onChange={(event) => setFavoritesOnly(event.target.checked)}
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    {t("starredOnly")}
                  </label>
                  <button
                    type="button"
                    onClick={() => setAdvancedFiltersOpen((open) => !open)}
                    aria-expanded={advancedFiltersOpen}
                    aria-controls="candidate-jobs-advanced-filters"
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors sm:text-xs ${activeAdvancedCount > 0 || advancedFiltersOpen
                      ? "border-[#2146f5]/40 bg-[#2146f5]/5 text-[#2146f5]"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                  >
                    <Setting4 className="h-4 w-4" aria-hidden />
                    <span className="hidden sm:inline">{t("advancedFilters")}</span>
                    <span className="sm:hidden">{tc("filters")}</span>
                    {activeAdvancedCount > 0 ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1.5 text-[10px] font-bold leading-none text-white">
                        {activeAdvancedCount}
                      </span>
                    ) : null}
                  </button>
                </div>
                {/* Mobile: sort + starred-only revealed when advanced is open. */}
                {advancedFiltersOpen ? (
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:hidden">
                    <CandidateFilterSelect
                      size="compact"
                      value={sortValue}
                      options={sortOptions}
                      placeholder={t("sortPlaceholder")}
                      onChange={(value) => setSortValue(value as typeof sortValue)}
                    />
                    <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 sm:text-xs">
                      <input
                        type="checkbox"
                        checked={favoritesOnly}
                        onChange={(event) => setFavoritesOnly(event.target.checked)}
                        className="h-3.5 w-3.5 shrink-0"
                      />
                      {t("starredOnly")}
                    </label>
                  </div>
                ) : null}

                {advancedFiltersOpen ? (
                  <div
                    id="candidate-jobs-advanced-filters"
                    className="mt-3 border-t border-slate-100 pt-3"
                  >
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                      <CandidateFilterSelect
                        size="compact"
                        value={salesInteractionFormatFilter}
                        options={filterOptionsSalesFormat}
                        onChange={setSalesInteractionFormatFilter}
                      />
                      <CandidateFilterSelect
                        size="compact"
                        value={employmentTypeFilter}
                        options={filterOptionsEmploymentType}
                        onChange={setEmploymentTypeFilter}
                      />
                      <CandidateFilterSelect
                        size="compact"
                        value={jobRegionFilter}
                        options={filterOptionsJobRegion}
                        onChange={setJobRegionFilter}
                      />
                      <CandidateFilterSelect
                        size="compact"
                        value={languageFilter}
                        options={filterOptionsLanguage}
                        onChange={setLanguageFilter}
                      />
                      <CandidateFilterSelect
                        size="compact"
                        value={employmentScopeFilter}
                        options={filterOptionsEmploymentScope}
                        onChange={setEmploymentScopeFilter}
                      />
                      <CandidateFilterSelect
                        size="compact"
                        value={leadOriginFilter}
                        options={filterOptionsLeadOrigin}
                        onChange={setLeadOriginFilter}
                      />
                      <CandidateFilterSelect
                        size="compact"
                        value={requiredExperienceFilter}
                        options={filterOptionsRequiredExperience}
                        onChange={setRequiredExperienceFilter}
                      />
                      <CandidateFilterSelect
                        size="compact"
                        value={customerTypeFilter}
                        options={filterOptionsCustomerType}
                        onChange={setCustomerTypeFilter}
                      />
                      <input
                        value={minSalaryFilter}
                        onChange={(event) => setMinSalaryFilter(event.target.value)}
                        placeholder={t("minSalary")}
                        inputMode="numeric"
                        className="h-8 min-w-0 rounded-lg border border-slate-200 px-2 text-sm text-slate-700 sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      />
                      <input
                        value={maxSalaryFilter}
                        onChange={(event) => setMaxSalaryFilter(event.target.value)}
                        placeholder={t("maxSalary")}
                        inputMode="numeric"
                        className="h-8 min-w-0 rounded-lg border border-slate-200 px-2 text-sm text-slate-700 sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      />
                    </div>
                    {activeAdvancedCount > 0 ? (
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={clearAdvanced}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden />
                          {t("clearAdvancedFilters")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })()}

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <CandidateJobsGrid
            jobs={tab === "recommended" ? visibleJobs : visibleFreeJobs}
            loading={tab === "recommended" ? loading : freeLoading}
            showProfileCompletionPrompt={tab === "recommended" ? showProfileCompletionPrompt : false}
            variant={tab}
            preview={tab === "recommended" && previewMode}
            onApply={openApplyModal}
            onReport={reportJob}
            onFavorite={toggleFavorite}
            onViewDetails={viewJobDetails}
            applyingJobId={applyingJobId}
            reportingJobId={reportingJobId}
            favoritingJobId={favoritingJobId}
          />
        </div>

        {applyModalShouldRender ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button
              className={`absolute inset-0 cursor-default bg-[#0b102c]/55 transition-opacity duration-300 ${applyModalVisible ? "opacity-100" : "opacity-0"}`}
              type="button"
              onClick={() => {
                setApplyModalOpen(false);
                setJobToApply(null);
                setApplyNote("");
              }}
              aria-label={t("closeModal")}
            />
            <div
              className={`relative z-10 w-full max-w-lg rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] transition-all duration-300 ${applyModalVisible
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-4 scale-95 opacity-0"
                }`}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex flex-col items-center text-center">
                <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#02A391]">
                  <DocumentText className="h-8 w-8 text-white" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900">
                  {t("applyModalTitle")}
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  {t("applyModalHint")}
                </p>
              </div>
              <textarea
                value={applyNote}
                onChange={(event) => setApplyNote(event.target.value)}
                className="mt-6 min-h-[140px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#2146f5] focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("applyModalPlaceholder")}
              />
              <div className="mt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setApplyModalOpen(false);
                    setJobToApply(null);
                    setApplyNote("");
                  }}
                  className="rounded-xl border border-[#2146f5] bg-white px-6 py-2.5 text-sm font-semibold text-[#2146f5] transition-colors hover:bg-blue-50 cursor-pointer"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  onClick={applyToJob}
                  disabled={applyingJobId !== null}
                  className="inline-flex min-w-[100px] items-center justify-center rounded-xl bg-[#2146f5] px-6 py-2.5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-70 hover:bg-[#1a3ae0] cursor-pointer"
                >
                  {applyingJobId ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    </>
                  ) : (
                    t("send")
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <CandidateJobDetailsModal
          isOpen={jobDetailsModalOpen}
          jobId={selectedJobId}
          onClose={() => {
            setJobDetailsModalOpen(false);
            setSelectedJobId(null);
          }}
          onNotRelevantChange={(changedJobId, nextValue) => {
            setJobs((prev) =>
              prev.map((job) =>
                job.id === changedJobId ? { ...job, notRelevant: nextValue } : job,
              ),
            );
            setFreeJobs((prev) =>
              prev.map((job) =>
                job.id === changedJobId ? { ...job, notRelevant: nextValue } : job,
              ),
            );
          }}
        />

        {/* <section className="rounded-xl border border-slate-200 bg-white p-5">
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
        </section> */}
      </div>
    </>
  );
}
