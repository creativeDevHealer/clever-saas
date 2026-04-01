"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle, FileCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

import CandidateDashboardShell from "./components/CandidateDashboardShell";
import CandidateJobDetailsModal from "./components/CandidateJobDetailsModal";
import CandidateJobsGrid, { type RecommendedJob } from "./components/CandidateJobsGrid";
import CandidateFreeJobsGrid, { type FreeJob } from "./components/CandidateFreeJobsGrid";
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

function optionLabel(options: Array<{ value: string; label: string }>, value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

function formatSalesInteractionFormat(value: string | null | undefined) {
  const values = parseMultiSelect(value);
  if (!values.length) return "-";
  return values.map((item) => optionLabel(SALES_INTERACTION_FORMAT_OPTIONS, item)).join(", ");
}

function formatEmployment(
  employmentType: string | null | undefined,
  employmentScope: string | null | undefined,
) {
  const parts: string[] = [];
  if (employmentType) {
    parts.push(optionLabel(EMPLOYMENT_TYPE_OPTIONS, employmentType));
  }
  if (employmentScope) {
    parts.push(optionLabel(EMPLOYMENT_SCOPE_OPTIONS, employmentScope));
  }
  return parts.length > 0 ? parts.join(" / ") : "-";
}

export default function CandidateDashboardPage() {
  const [jobs, setJobs] = useState<RecommendedJob[]>([]);
  const [freeJobs, setFreeJobs] = useState<FreeJob[]>([]);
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
  const [assessmentCompleted, setAssessmentCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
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
  const [sortValue, setSortValue] = useState<"newest" | "match" | "az">("newest");
  const [jobDetailsModalOpen, setJobDetailsModalOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [applyModalVisible, setApplyModalVisible] = useState(false);
  const [applyModalShouldRender, setApplyModalShouldRender] = useState(false);
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [showProfileCompletionPrompt, setShowProfileCompletionPrompt] = useState(false);
  const jobChannelRef = useRef<RealtimeChannel | null>(null);

  function getJobExpirationDate(job: RecommendedJob): string | null {
    if (job.expiresAt) return job.expiresAt;
    const publishedAt = job.postedAt;
    const adDurationWeeks = job.adDuration;
    if (publishedAt && adDurationWeeks != null && adDurationWeeks > 0) {
      const base = new Date(publishedAt);
      return new Date(base.getTime() + adDurationWeeks * 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    return null;
  }

  const visibleJobs = useMemo(() => {
    const list = favoritesOnly ? jobs.filter((job) => job.favorited) : jobs;
    if (sortValue === "az") {
      return [...list].sort((a, b) =>
        (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" }),
      );
    }
    if (sortValue === "match") {
      return [...list].sort((a, b) => (b.match ?? 0) - (a.match ?? 0));
    }
    // newest (most recent first)
    return [...list].sort((a, b) => {
      const aTs = a.postedAt ? new Date(a.postedAt).getTime() : 0;
      const bTs = b.postedAt ? new Date(b.postedAt).getTime() : 0;
      return bTs - aTs;
    });
  }, [jobs, favoritesOnly, sortValue]);

  const visibleFreeJobs = useMemo(() => {
    const list = favoritesOnly ? freeJobs.filter((job) => job.favorited) : freeJobs;
    if (sortValue === "az") {
      return [...list].sort((a, b) =>
        (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" }),
      );
    }
    return [...list].sort((a, b) => {
      const aTs = a.postedAt ? new Date(a.postedAt).getTime() : 0;
      const bTs = b.postedAt ? new Date(b.postedAt).getTime() : 0;
      return bTs - aTs;
    });
  }, [freeJobs, favoritesOnly, sortValue]);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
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

      const [jobsResponse] = await Promise.all([
        fetch(`/api/jobs?${params.toString()}`, { cache: "no-store" }),
        // fetch("/api/assessment", { cache: "no-store" }),
      ]);
      const payload = (await jobsResponse.json()) as {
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
          scorePercent: number;
          publishedAt?: string | null;
          expiresAt?: string | null;
          adDuration?: number | null;
          applied: boolean;
          anonymousEmployer?: boolean;
        }>;
      };
      // const assessmentPayload = (await assessmentResponse.json()) as {
      //   completed?: boolean;
      //   scores?: {
      //     confidenceScore: number;
      //     objectionHandlingScore: number;
      //     proactivityScore: number;
      //     resilienceScore: number;
      //   } | null;
      // };

      if (jobsResponse.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!jobsResponse.ok || !payload.jobs) {
        setError(payload.error ?? "Failed to load jobs.");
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
          match: job.scorePercent,
          postedAt: job.publishedAt ?? null,
          expiresAt: job.expiresAt ?? null,
          adDuration: job.adDuration ?? null,
          applied: job.applied,
          // favorited: favoriteIds.has(job.id),
        }))
        .sort((a, b) => b.match - a.match);

      setJobs(mappedJobs);
      // setFavoritedJobIds(favoriteIds);

      // setAssessmentCompleted(Boolean(assessmentPayload.completed));
      // if (assessmentPayload.scores) {
      //   setAssessmentScores([
      //     {
      //       name: "Confidence",
      //       score: assessmentPayload.scores.confidenceScore,
      //       average: 66,
      //     },
      //     {
      //       name: "Objection Handling",
      //       score: assessmentPayload.scores.objectionHandlingScore,
      //       average: 63,
      //     },
      //     {
      //       name: "Proactivity",
      //       score: assessmentPayload.scores.proactivityScore,
      //       average: 68,
      //     },
      //     {
      //       name: "Resilience",
      //       score: assessmentPayload.scores.resilienceScore,
      //       average: 69,
      //     },
      //   ]);
      // } else {
      //   setAssessmentScores([]);
      // }
    } catch {
      setError("Unexpected network error while loading jobs.");
    } finally {
      setLoading(false);
    }
  }, [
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
    setFreeLoading(true);
    setError("");

    try {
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

      const response = await fetch(`/api/jobs/free?${params.toString()}`, { cache: "no-store" });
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
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.jobs) {
        setError(payload.error ?? "Failed to load jobs.");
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
        postedAt: job.publishedAt ?? null,
        expiresAt: job.expiresAt ?? null,
        adDuration: job.adDuration ?? null,
        applied: job.applied,
      }));

      setFreeJobs(mapped);
    } catch {
      setError("Unexpected network error while loading jobs.");
    } finally {
      setFreeLoading(false);
    }
  }, [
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

  useEffect(() => {
    void (async () => {
      const meResponse = await fetch("/api/auth/me", { cache: "no-store" });
      if (meResponse.ok) {
        const mePayload = (await meResponse.json()) as {
          candidate?: {
            id?: string;
            residenceCity?: string | null;
            availability?: string | null;
            employmentType?: string | null;
            leadTypes?: string | null;
            languages?: string | null;
            candidateBenefitsPerks?: string | null;
          };
        };
        if (mePayload.candidate?.id) {
          setCandidateId(mePayload.candidate.id);
        }
        const hasResidenceCity = Boolean(mePayload.candidate?.residenceCity?.trim());
        const hasAvailability = Boolean(mePayload.candidate?.availability?.trim());
        const hasEmploymentType = Boolean(mePayload.candidate?.employmentType?.trim());
        const hasLeadTypes = parseMultiSelect(mePayload.candidate?.leadTypes).length > 0;
        const hasLanguages = parseMultiSelect(mePayload.candidate?.languages).length > 0;
        const hasBenefitsPerks = parseMultiSelect(mePayload.candidate?.candidateBenefitsPerks).length > 0;
        setShowProfileCompletionPrompt(
          !hasResidenceCity ||
          !hasAvailability ||
          !hasEmploymentType ||
          !hasLeadTypes ||
          !hasLanguages ||
          !hasBenefitsPerks,
        );
      }
    })();
  }, []);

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
        async (payload) => {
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

            toast.info("A new job is published. Please check inbox and refresh the page.", {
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
        async (payload) => {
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
            if (!matchingJob || matchingJob.scorePercent < 50) {
              return;
            }

            toast.info("A new job is published. Please check inbox and refresh the page.", {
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
  }, [candidateId]);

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

  const openApplyModal = (id: string) => {
    if (showProfileCompletionPrompt) {
      toast.warning(
        "You have not completed all 10 mandatory criteria yet. Please complete your profile.",
      );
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

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        toast.error(payload.error ?? "Failed to apply for this job.");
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
      toast.success("Application submitted successfully!");
    } catch {
      toast.error("Unexpected network error while applying.");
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
        toast.error("Failed to update favorite.");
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
      toast.error("Unexpected network error while updating favorite.");
    } finally {
      setFavoritingJobId(null);
    }
  };

  const reportJob = async (id: string) => {
    if (reportingJobId) {
      return;
    }

    const reason = window.prompt("Why are you reporting this job?");
    if (!reason) {
      return;
    }

    const details = window.prompt("Additional details (optional)") || null;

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
        setError(payload.error ?? "Failed to submit report.");
        return;
      }

      window.alert("Report submitted. Thank you.");
    } catch {
      setError("Unexpected network error while submitting report.");
    } finally {
      setReportingJobId(null);
    }
  };

  return (
    <CandidateDashboardShell>
      <div className="flex flex-col gap-6 h-full px-6 py-6 text-slate-900 md:px-8 md:py-8" dir="rtl">
        <div className="flex-shrink-0 space-y-6">
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-right">
              <h1 className="text-xl font-semibold text-slate-900">Job Search</h1>
              <p className="text-sm text-slate-600">
                {tab === "recommended"
                  ? "System recommendations ranked by match percentage."
                  : "Free search: browse and search all live jobs."}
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
                  Matched Jobs
                </button>
                <button
                  type="button"
                  onClick={() => setTab("free")}
                  className={`h-9 rounded-xl px-4 text-sm font-semibold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 ${tab === "free"
                    ? "bg-slate-700 text-white shadow"
                    : "text-slate-700 hover:bg-slate-50"
                    }`}
                >
                  Free Search
                </button>
              </div>
            </div>
          </section>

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

          <section className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search jobs"
                className="h-8 min-w-0 rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
              <CandidateFilterSelect
                size="compact"
                value={sortValue}
                options={[
                  { value: "newest", label: "Most Recent" },
                  ...(tab === "recommended" ? [{ value: "match", label: "Best Match" } as const] : []),
                  { value: "az", label: "A-Z" },
                ]}
                placeholder="Sort By ..."
                onChange={(value) => setSortValue(value as typeof sortValue)}
              />
              <label className="inline-flex h-8 min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={favoritesOnly}
                  onChange={(event) => setFavoritesOnly(event.target.checked)}
                  className="h-3.5 w-3.5 shrink-0"
                />
                Starred only
              </label>
              <CandidateFilterSelect
                size="compact"
                value={salesInteractionFormatFilter}
                options={[
                  { value: "all", label: "All interaction formats" },
                  ...SALES_INTERACTION_FORMAT_OPTIONS,
                ]}
                onChange={setSalesInteractionFormatFilter}
              />
              <CandidateFilterSelect
                size="compact"
                value={employmentTypeFilter}
                options={[
                  { value: "all", label: "All employment types" },
                  ...EMPLOYMENT_TYPE_OPTIONS,
                ]}
                onChange={setEmploymentTypeFilter}
              />
              <CandidateFilterSelect
                size="compact"
                value={jobRegionFilter}
                options={[
                  { value: "all", label: "All regions" },
                  ...JOB_REGION_OPTIONS,
                ]}
                onChange={setJobRegionFilter}
              />
              <CandidateFilterSelect
                size="compact"
                value={languageFilter}
                options={[
                  { value: "all", label: "All languages" },
                  ...LANGUAGE_OPTIONS,
                ]}
                onChange={setLanguageFilter}
              />
              <CandidateFilterSelect
                size="compact"
                value={employmentScopeFilter}
                options={[
                  { value: "all", label: "All employment scopes" },
                  ...EMPLOYMENT_SCOPE_OPTIONS,
                ]}
                onChange={setEmploymentScopeFilter}
              />
              <CandidateFilterSelect
                size="compact"
                value={leadOriginFilter}
                options={[
                  { value: "all", label: "All lead origins" },
                  ...LEAD_ORIGIN_OPTIONS,
                ]}
                onChange={setLeadOriginFilter}
              />
              <CandidateFilterSelect
                size="compact"
                value={requiredExperienceFilter}
                options={[
                  { value: "all", label: "All experience" },
                  ...REQUIRED_EXPERIENCE_OPTIONS,
                ]}
                onChange={setRequiredExperienceFilter}
              />
              <CandidateFilterSelect
                size="compact"
                value={customerTypeFilter}
                options={[
                  { value: "all", label: "All customer types" },
                  ...CUSTOMER_TYPE_OPTIONS,
                ]}
                onChange={setCustomerTypeFilter}
              />
              <input
                value={minSalaryFilter}
                onChange={(event) => setMinSalaryFilter(event.target.value)}
                placeholder="Min salary"
                inputMode="numeric"
                className="h-8 min-w-0 rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
              <input
                value={maxSalaryFilter}
                onChange={(event) => setMaxSalaryFilter(event.target.value)}
                placeholder="Max salary"
                inputMode="numeric"
                className="h-8 min-w-0 rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
            </div>
          </section>

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          {tab === "recommended" ? (
            <CandidateJobsGrid
              jobs={visibleJobs}
              loading={loading}
              showProfileCompletionPrompt={showProfileCompletionPrompt}
              onApply={openApplyModal}
              onReport={reportJob}
              onFavorite={toggleFavorite}
              onViewDetails={viewJobDetails}
              applyingJobId={applyingJobId}
              reportingJobId={reportingJobId}
              favoritingJobId={favoritingJobId}
            />
          ) : (
            <CandidateFreeJobsGrid
              jobs={visibleFreeJobs}
              loading={freeLoading}
              onApply={openApplyModal}
              onReport={reportJob}
              onFavorite={toggleFavorite}
              onViewDetails={viewJobDetails}
              applyingJobId={applyingJobId}
              reportingJobId={reportingJobId}
              favoritingJobId={favoritingJobId}
            />
          )}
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
              aria-label="Close modal"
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
                  <FileCheck className="h-8 w-8 text-white" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900">
                  Apply to Job
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Add an optional note to the employer
                </p>
              </div>
              <textarea
                value={applyNote}
                onChange={(event) => setApplyNote(event.target.value)}
                className="mt-6 min-h-[140px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#2146f5] focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="e.g. I'm particularly interested in this role because..."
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
                  Cancel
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
                    "Send"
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
    </CandidateDashboardShell>
  );
}
