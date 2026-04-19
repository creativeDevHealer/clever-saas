"use client";

import { ExternalLink, Loader2, MessageSquare, Rocket, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

import EmployerAdsGrid from "./components/EmployerAdsGrid";
import EmployerAdsToolbar from "./components/EmployerAdsToolbar";
import EmployerDashboardShell from "./components/EmployerDashboardShell";
import EmployerMessageComposerModal from "./components/EmployerMessageComposerModal";
import EmployerJobPostingViewModal from "./components/EmployerJobPostingViewModal";
import {
  type EmployerAdsSort,
  type EmployerAgentFilter,
  type EmployerAgentType,
  type EmployerJobPostingPayload,
  type EmployerPosting,
  type EmployerSubscription,
} from "./components/ads-types";

const EmployerJobPostingEditor = dynamic(
  () => import("./components/EmployerJobPostingEditor"),
  {
    ssr: false,
    loading: () => (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0b102c]/55 p-4"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-10 w-10 animate-spin text-white" aria-hidden />
      </div>
    ),
  },
);

const EmployerCandidateProfileModal = dynamic(
  () =>
    import("./components/EmployerCandidateProfileModal").then((m) => m.EmployerCandidateProfileModal),
  {
    ssr: false,
    loading: () => (
      <div
        className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-4"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-10 w-10 animate-spin text-slate-600" aria-hidden />
      </div>
    ),
  },
);

const fallbackSubscription: EmployerSubscription = {
  active: false,
  planName: "Basic",
  tokens: 0,
  durationWeeks: 2,
  expiresAt: null,
};

function mapAgentType(value: string | null | undefined): EmployerAgentType {
  const normalized = value?.toLowerCase().trim() ?? "";

  if (normalized.includes("frontline")) return "frontline";
  if (normalized.includes("retail")) return "retail_floor";
  if (normalized.includes("hybrid")) return "hybrid";
  if (normalized.includes("field")) return "field";
  if (normalized.includes("manager")) return "manager";
  return "phone";
}

function mapStatus(value: string): EmployerPosting["status"] {
  if (value === "LIVE") return "live";
  if (value === "CLOSED") return "closed";
  if (value === "EXPIRED") return "expired";
  if (value === "PENDING_PAYMENT") return "pending_payment";
  return "draft";
}

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "?";
  return chunks[0].slice(0, 1).toUpperCase();
}

type JobApiItem = {
  id: string;
  title: string;
  employer?: { logoUrl?: string | null };
  description?: string | null;
  requiredExperience?: string | null;
  adVisibility?: string | null;
  adDuration?: number | null;
  keyResponsibilities?: string | null;
  minimumRequirements?: string | null;
  jobRegion?: string | null;
  workLocation?: string | null;
  salesInteractionFormat?: string | null;
  employmentScope?: string | null;
  daysWorkingHoursRange?: string | null;
  languagesRequired?: string | null;
  employmentType?: string | null;
  productsServicesSold?: string | null;
  customerTypes?: string | null;
  leadOrigin?: string | null;
  averageTenureSalesReps?: string | null;
  averageDealSize?: number | null;
  baseSalary?: number | null;
  averageTotalCompensation?: number | null;
  maximumTotalCompensation?: number | null;
  trainingProgramAvailable?: string | null;
  trainingProgramDuration?: string | null;
  salesDepartmentTenure?: string | null;
  salesDepartmentSize?: string | null;
  salesManagerTenure?: string | null;
  companyTenure?: string | null;
  salesMethodology?: string | null;
  salesRepBenefitsPerks?: string | null;
  kpisMeasurements?: string | null;
  coachingRoutineCoachType?: string | null;
  anonymous?: boolean;
  region?: string | null;
  city?: string | null;
  agentType?: string | null;
  availability?: string | null;
  leadTypes?: string | null;
  employmentExtent?: string | null;
  geographicFocus?: string | null;
  languages?: string | null;
  experienceBracket?: string | null;
  totalSalary?: number | null;
  positionScope?: string | null;
  interactionType?: string | null;
  optionalFieldsJson?: string | null;
  mandatoryCriteriaCount: number;
  missingMandatoryCriteria?: string[];
  status: "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED";
  createdAt: string;
  publishedAt?: string | null;
  expiresAt?: string | null;
  applicantsCount?: number;
  applications?: Array<unknown>;
};

function mapPostingFromApi(job: JobApiItem): EmployerPosting {
  return {
    id: job.id,
    title: job.title,
    iconUrl: job.employer?.logoUrl ?? null,
    description: job.description ?? null,
    requiredExperience: job.requiredExperience ?? job.experienceBracket ?? null,
    adVisibility: job.adVisibility ?? (job.anonymous ? "Anonymous" : "Public"),
    adDuration: job.adDuration ?? null,
    keyResponsibilities: job.keyResponsibilities ?? null,
    minimumRequirements: job.minimumRequirements ?? null,
    jobRegion: job.jobRegion ?? job.region ?? "-",
    workLocation: job.workLocation ?? job.city ?? null,
    salesInteractionFormat: job.salesInteractionFormat ?? job.agentType ?? job.interactionType ?? null,
    employmentScope: job.employmentScope ?? job.employmentExtent ?? null,
    daysWorkingHoursRange: job.daysWorkingHoursRange ?? null,
    languagesRequired: job.languagesRequired ?? job.languages ?? null,
    employmentType: job.employmentType ?? null,
    productsServicesSold: job.productsServicesSold ?? null,
    customerTypes: job.customerTypes ?? null,
    leadOrigin: job.leadOrigin ?? job.leadTypes ?? null,
    averageTenureSalesReps: job.averageTenureSalesReps ?? null,
    averageDealSize: job.averageDealSize ?? null,
    baseSalary: job.baseSalary ?? null,
    averageTotalCompensation: job.averageTotalCompensation ?? job.totalSalary ?? null,
    maximumTotalCompensation: job.maximumTotalCompensation ?? null,
    trainingProgramAvailable: job.trainingProgramAvailable ?? null,
    trainingProgramDuration: job.trainingProgramDuration ?? null,
    salesDepartmentTenure: job.salesDepartmentTenure ?? null,
    salesDepartmentSize: job.salesDepartmentSize ?? null,
    salesManagerTenure: job.salesManagerTenure ?? null,
    companyTenure: job.companyTenure ?? null,
    salesMethodology: job.salesMethodology ?? null,
    salesRepBenefitsPerks: job.salesRepBenefitsPerks ?? null,
    kpisMeasurements: job.kpisMeasurements ?? null,
    coachingRoutineCoachType: job.coachingRoutineCoachType ?? null,
    anonymous: Boolean(job.anonymous),
    region: job.region ?? "-",
    city: job.city ?? null,
    rawAgentType: job.agentType ?? null,
    availability: job.availability ?? null,
    leadTypes: job.leadTypes ?? null,
    employmentExtent: job.employmentExtent ?? null,
    geographicFocus: job.geographicFocus ?? null,
    languages: job.languages ?? null,
    experienceBracket: job.experienceBracket ?? null,
    totalSalary: job.totalSalary ?? null,
    positionScope: job.positionScope ?? null,
    interactionType: job.interactionType ?? null,
    optionalFieldsJson: job.optionalFieldsJson ?? null,
    agentType: mapAgentType(job.agentType),
    mandatoryCount: job.mandatoryCriteriaCount,
    missingMandatoryCriteria: job.missingMandatoryCriteria ?? [],
    applicants: job.applicantsCount ?? job.applications?.length ?? 0,
    createdAt: job.createdAt,
    publishedAt: job.publishedAt ?? null,
    expiresAt: job.expiresAt ?? null,
    status: mapStatus(job.status),
    editorMode:
      (job as { editorMode?: string | null }).editorMode?.toUpperCase() === "ADVANCED"
        ? "advanced"
        : (job as { editorMode?: string | null }).editorMode?.toUpperCase() === "REGULAR"
          ? "regular"
          : null,
  };
}

export default function EmployerDashboard() {
  const tCand = useTranslations("employerCandidates");
  const router = useRouter();
  const [postings, setPostings] = useState<EmployerPosting[]>([]);
  const [subscription, setSubscription] = useState<EmployerSubscription>(fallbackSubscription);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [employerId, setEmployerId] = useState<string | null>(null);
  const applicationChannelRef = useRef<RealtimeChannel | null>(null);

  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState<EmployerAdsSort>("newest");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [showDrafts, setShowDrafts] = useState(true);
  // const [purchaseOpen, setPurchaseOpen] = useState(false); // Commented out - purchase feature skipped
  // const [packagePostings, setPackagePostings] = useState(3); // Commented out - purchase feature skipped
  // const [packageDuration, setPackageDuration] = useState<2 | 4>(2); // Commented out - purchase feature skipped
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [postingToPublish, setPostingToPublish] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [postingToDelete, setPostingToDelete] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"create" | "edit">("create");
  const [editingPostingId, setEditingPostingId] = useState<string | null>(null);
  const [editorError, setEditorError] = useState("");
  const [candidatesModalOpen, setCandidatesModalOpen] = useState(false);
  const [candidatesModalJobId, setCandidatesModalJobId] = useState<string | null>(null);
  const [candidatesModalJobTitle, setCandidatesModalJobTitle] = useState("");
  const [candidatesModalSource, setCandidatesModalSource] = useState<"matched" | "applied">("matched");
  const [candidatesModalList, setCandidatesModalList] = useState<
    Array<{
      candidateId: string;
      candidateName: string;
      fitPercent: number;
      profilePictureUrl?: string | null;
      experienceMonths?: number | null;
      totalSalaryExpectation?: number | null;
      hasConversation?: boolean;
      rejected?: boolean;
    }>
  >([]);
  const [candidatesModalRefresh, setCandidatesModalRefresh] = useState(0);
  const [candidatesModalLoading, setCandidatesModalLoading] = useState(false);
  const [messagingCandidateId, setMessagingCandidateId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerCandidate, setComposerCandidate] = useState<{ id: string; name: string } | null>(null);
  const [candidateProfileModalOpen, setCandidateProfileModalOpen] = useState(false);
  const [candidateProfileModalCandidateId, setCandidateProfileModalCandidateId] = useState<string | null>(null);
  const [viewPostingId, setViewPostingId] = useState<string | null>(null);

  const openCandidateProfileModal = useCallback((candidateId: string) => {
    setCandidateProfileModalCandidateId(candidateId);
    setCandidateProfileModalOpen(true);
  }, []);

  const closeCandidateProfileModal = useCallback(() => {
    setCandidateProfileModalOpen(false);
    setCandidateProfileModalCandidateId(null);
  }, []);

  const openViewCandidates = useCallback((jobId: string, jobTitle: string) => {
    setCandidatesModalJobId(jobId);
    setCandidatesModalJobTitle(jobTitle);
    setCandidatesModalSource("matched");
    setCandidatesModalOpen(true);
  }, []);

  const closeCandidatesModal = useCallback(() => {
    setCandidatesModalOpen(false);
    setCandidatesModalJobId(null);
    setCandidatesModalJobTitle("");
    setCandidatesModalSource("matched");
    setCandidatesModalList([]);
  }, []);

  const formatExperience = (months: number | null | undefined) => {
    if (!months || months <= 0) return tCand("experienceNone");
    const years = Math.floor(months / 12);
    const roundedYears = Math.max(1, Math.round(months / 12));
    const labelYears = years <= 0 ? roundedYears : years;
    return labelYears === 1
      ? tCand("experienceYear", { n: labelYears })
      : tCand("experienceYears", { n: labelYears });
  };

  const formatCurrency = (amount: number | null | undefined) => {
    if (amount == null || !Number.isFinite(amount) || amount <= 0) return "—";
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "ILS",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const openMessageComposer = useCallback(
    (candidateId: string, candidateName: string) => {
      if (messagingCandidateId) return;
      setComposerCandidate({ id: candidateId, name: candidateName });
      setComposerOpen(true);
    },
    [messagingCandidateId],
  );

  const sendComposerMessage = useCallback(
    async (message: string) => {
      if (!composerCandidate?.id || messagingCandidateId) return;

      setMessagingCandidateId(composerCandidate.id);
      try {
        const response = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidateId: composerCandidate.id,
            jobId: candidatesModalJobId ?? null,
            initialMessage: message,
          }),
        });
        const payload = (await response.json()) as { error?: string; conversation?: { id: string } };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.conversation?.id) {
          toast.error(payload.error ?? "Failed to send message.");
          return;
        }

        router.push(`/dashboard/employer/messages?conversation=${payload.conversation.id}`);
      } catch {
        toast.error("Unexpected network error while sending message.");
      } finally {
        setMessagingCandidateId(null);
      }
    },
    [candidatesModalJobId, composerCandidate, messagingCandidateId, router],
  );

  const fetchData = useCallback(async () => {
    setLoading(true);

    try {
      const [jobsResponse, employerResponse] = await Promise.all([
        fetch("/api/jobs", { cache: "no-store" }),
        fetch("/api/onboarding/employer", { cache: "no-store" }),
      ]);

      if (jobsResponse.status === 401 || employerResponse.status === 401) {
        window.location.href = "/";
        return;
      }

      const jobsPayload = (await jobsResponse.json()) as {
        error?: string;
        jobs?: JobApiItem[];
      };

      const employerPayload = (await employerResponse.json()) as {
        error?: string;
        employer?: {
          id?: string;
          postingDurationWeeks?: number | null;
          postingPackageSize?: number | null;
        };
        subscription?: {
          active?: boolean;
          planType?: "BASIC" | "PREMIUM";
          tokensRemaining?: number;
          durationWeeks?: number;
          expiresAt?: string | null;
        } | null;
      };

      if (!jobsResponse.ok || !jobsPayload.jobs) {
        toast.error(jobsPayload.error ?? "Failed to load job postings.");
        return;
      }

      if (!employerResponse.ok) {
        toast.error(employerPayload.error ?? "Failed to load subscription data.");
        return;
      }

      setPostings(jobsPayload.jobs.map(mapPostingFromApi));

      const subscriptionData = employerPayload.subscription;
      const employerData = employerPayload.employer;
      if (employerData?.id) {
        setEmployerId(employerData.id);
      }
      const durationWeeks =
        subscriptionData?.durationWeeks ?? employerData?.postingDurationWeeks ?? 2;
      const packageSize =
        subscriptionData?.tokensRemaining ?? employerData?.postingPackageSize ?? 0;

      setSubscription({
        active: Boolean(subscriptionData?.active),
        planName: subscriptionData?.planType === "PREMIUM" ? "Premium" : "Basic",
        tokens: packageSize,
        durationWeeks: durationWeeks === 4 ? 4 : 2,
        expiresAt: subscriptionData?.expiresAt ?? null,
      });
    } catch {
      toast.error("Unexpected network error while loading dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!employerId) return;

    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`applications:${employerId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "Application",
          filter: `employerId=eq.${employerId}`,
        },
        (payload) => {
          if (!payload.new) {
            return;
          }

          const newApplication = payload.new as {
            id: string;
            jobId: string;
            candidateId: string;
            employerId: string;
          };

          if (newApplication.employerId !== employerId) {
            return;
          }

          setPostings((prev) =>
            prev.map((posting) =>
              posting.id === newApplication.jobId
                ? { ...posting, applicants: posting.applicants + 1 }
                : posting
            )
          );
        },
      )
      .subscribe();

    applicationChannelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [employerId]);

  useEffect(() => {
    if (!candidatesModalOpen || !candidatesModalJobId) {
      setCandidatesModalList([]);
      return;
    }
    let active = true;
    setCandidatesModalLoading(true);
    const url = `/api/employer/candidates?jobId=${encodeURIComponent(candidatesModalJobId)}&source=${encodeURIComponent(candidatesModalSource)}`;
    fetch(url, { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: {
        error?: string;
        candidates?: Array<{
          candidateId: string;
          candidateName: string;
          fitPercent: number;
          profilePictureUrl?: string | null;
          experienceMonths?: number | null;
          totalSalaryExpectation?: number | null;
          hasConversation?: boolean;
          rejected?: boolean;
        }>;
      }) => {
        if (!active) return;
        setCandidatesModalLoading(false);
        if (payload.candidates) setCandidatesModalList(payload.candidates);
        else setCandidatesModalList([]);
      })
      .catch(() => {
        if (active) setCandidatesModalLoading(false);
        setCandidatesModalList([]);
      });
    return () => {
      active = false;
    };
  }, [candidatesModalOpen, candidatesModalJobId, candidatesModalSource, candidatesModalRefresh]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("checkout_session");
    const paymentState = params.get("payment");

    if (paymentState === "cancelled") {
      toast.error("Payment was cancelled.");
      params.delete("payment");
      const nextQuery = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
      );
      return;
    }

    if (!sessionId) {
      return;
    }

    let stopped = false;

    const pollStatus = async (attempt: number) => {
      if (stopped) return;

      try {
        const response = await fetch(
          `/api/payments/checkout-status?session_id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        const payload = (await response.json()) as {
          status?: "pending" | "paid" | "failed";
          error?: string;
        };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok) {
          toast.error(payload.error ?? "Failed to verify payment.");
          return;
        }

        if (payload.status === "paid") {
          // setPurchaseOpen(false); // Commented out - purchase feature skipped
          toast.success("Payment confirmed. Your subscription was updated.");
          params.delete("checkout_session");
          const nextQuery = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
          );
          await fetchData();
          return;
        }

        if (payload.status === "failed") {
          toast.error("Payment failed. Please try again.");
          return;
        }

        if (attempt < 20) {
          window.setTimeout(() => {
            void pollStatus(attempt + 1);
          }, 2000);
        } else {
          toast.error("Payment is still processing. Please refresh in a few seconds.");
        }
      } catch {
        toast.error("Failed to verify payment status.");
      }
    };

    void pollStatus(0);

    return () => {
      stopped = true;
    };
  }, [fetchData]);

  const stats = useMemo(() => {
    return {
      total: postings.length,
      live: postings.filter((posting) => posting.status === "live").length,
      pendingPayment: postings.filter((posting) => posting.status === "pending_payment").length,
    };
  }, [postings]);

  const visiblePostings = useMemo(() => {
    const normalizedSearch = searchValue.trim().toLowerCase();

    const filtered = postings.filter((posting) => {
      if (!showDrafts && posting.status === "draft") {
        return false;
      }

      if (agentFilter !== "all" && posting.agentType !== agentFilter) {
        return false;
      }

      if (normalizedSearch.length > 0) {
        const haystack = `${posting.title} ${posting.region}`.toLowerCase();
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }

      return true;
    });

    if (sortValue === "az") {
      return [...filtered].sort((left, right) =>
        (left.title ?? "").localeCompare(right.title ?? "", undefined, { sensitivity: "base" }),
      );
    }

    if (sortValue === "popular") {
      return [...filtered].sort((left, right) => (right.applicants ?? 0) - (left.applicants ?? 0));
    }

    // newest (most recent first)
    return [...filtered].sort((left, right) => {
      const leftTs = (left.publishedAt ?? left.createdAt) ? new Date(left.publishedAt ?? left.createdAt!).getTime() : 0;
      const rightTs = (right.publishedAt ?? right.createdAt) ? new Date(right.publishedAt ?? right.createdAt!).getTime() : 0;
      return rightTs - leftTs;
    });
  }, [postings, searchValue, showDrafts, agentFilter, sortValue]);

  const currentEditingPosting = useMemo(() => {
    if (!editingPostingId) {
      return null;
    }
    return postings.find((posting) => posting.id === editingPostingId) ?? null;
  }, [postings, editingPostingId]);

  const currentViewingPosting = useMemo(() => {
    if (!viewPostingId) return null;
    return postings.find((posting) => posting.id === viewPostingId) ?? null;
  }, [postings, viewPostingId]);

  const runAction = useCallback(
    async (action: () => Promise<void>) => {
      if (submitting) {
        return;
      }

      setSubmitting(true);

      try {
        await action();
      } finally {
        setSubmitting(false);
      }
    },
    [submitting],
  );

  const openCreateEditor = () => {
    setEditorMode("create");
    setEditingPostingId(null);
    setEditorError("");
    setEditorOpen(true);
  };

  const openEditEditor = (id: string) => {
    setEditorMode("edit");
    setEditingPostingId(id);
    setEditorError("");
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (submitting) {
      return;
    }
    setEditorOpen(false);
    setEditingPostingId(null);
    setEditorError("");
  };

  const openViewPosting = useCallback((jobId: string) => {
    setViewPostingId(jobId);
  }, []);

  const closeViewPosting = useCallback(() => {
    setViewPostingId(null);
  }, []);

  const savePosting = async (payload: EmployerJobPostingPayload & { status?: "DRAFT" }): Promise<string | null> => {
    if (submitting) {
      return null;
    }

    return new Promise((resolve, reject) => {
      void runAction(async () => {
        setEditorError("");

        const isEdit = editorMode === "edit";
        const postingId = editingPostingId;
        if (isEdit && !postingId) {
          setEditorError("Missing posting id for update.");
          reject(new Error("Missing posting id"));
          return;
        }

        const endpoint = isEdit ? `/api/jobs/${postingId}` : "/api/jobs";
        const method = isEdit ? "PATCH" : "POST";

        const response = await fetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const responsePayload = (await response.json()) as {
          error?: string;
          missingMandatoryCriteria?: string[];
          job?: { id: string };
        };

        if (response.status === 401) {
          window.location.href = "/";
          reject(new Error("Unauthorized"));
          return;
        }

        if (!response.ok) {
          const missing = responsePayload.missingMandatoryCriteria;
          const errorMessage =
            missing && missing.length > 0
              ? `${responsePayload.error ?? "Missing mandatory criteria."} (${missing.join(", ")})`
              : responsePayload.error ?? "Failed to save posting.";
          toast.error(errorMessage);
          setEditorError(errorMessage);
          reject(new Error(errorMessage));
          return;
        }

        const savedJobId = isEdit ? postingId : (responsePayload as { job?: { id: string } }).job?.id || null;

        if (!isEdit && savedJobId) {
          setEditingPostingId(savedJobId);
        }

        setEditorOpen(false);
        setEditingPostingId(null);
        if (payload.status === "DRAFT") {
          toast.success(isEdit ? "Job posting saved as draft." : "Job posting created as draft.");
        } else {
          toast.success(isEdit ? "Job posting updated." : "Job posting created.");
        }

        await fetchData();
        resolve(savedJobId);
      });
    });
  };

  const handlePublish = async (postingId: string) => {
    if (submitting) {
      return;
    }

    void runAction(async () => {
      const response = await fetch(`/api/jobs/${postingId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationWeeks: 2 }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        toast.error(payload.error ?? "Failed to publish posting.");
        return;
      }

      setEditorOpen(false);
      setEditingPostingId(null);
      toast.success("Job posting published successfully.");
      await fetchData();
    });
  };

  const deletePosting = (id: string) => {
    setPostingToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDeletePosting = () => {
    if (!postingToDelete) {
      return;
    }

    void runAction(async () => {
      const response = await fetch(`/api/jobs/${postingToDelete}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        toast.error(payload.error ?? "Failed to delete posting.");
        return;
      }

      setDeleteConfirmOpen(false);
      setPostingToDelete(null);
      toast.success("Job posting deleted.");
      await fetchData();
    });
  };

  const publishPosting = (id: string) => {
    setPostingToPublish(id);
    setPublishConfirmOpen(true);
  };

  const confirmPublishPosting = () => {
    if (!postingToPublish) {
      return;
    }

    void runAction(async () => {
      const response = await fetch(`/api/jobs/${postingToPublish}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationWeeks: subscription.durationWeeks }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      // if (response.status === 402) {
      //   setPurchaseOpen(true);
      //   toast.error(payload.error ?? "Subscription package required before publish.");
      //   await fetchData();
      //   return;
      // } // Commented out - purchase feature skipped

      if (!response.ok) {
        toast.error(payload.error ?? "Failed to publish posting.");
        return;
      }

      setPublishConfirmOpen(false);
      setPostingToPublish(null);
      toast.success("Job posting published.");
      await fetchData();
    });
  };

  const renewPosting = (id: string) => {
    publishPosting(id);
  };

  const closePosting = (id: string) => {
    void runAction(async () => {
      const response = await fetch(`/api/jobs/${id}/close`, {
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        toast.error(payload.error ?? "Failed to close posting.");
        return;
      }

      toast.success("Job posting closed.");
      await fetchData();
    });
  };

  // const purchasePostings = () => {
  //   void runAction(async () => {
  //     const nextPlanType = packagePostings >= 5 ? "PREMIUM" : "BASIC";
  //     const response = await fetch("/api/payments/checkout", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({
  //         planType: nextPlanType,
  //         postingPackageSize: packagePostings,
  //         durationWeeks: packageDuration,
  //         context: "dashboard",
  //       }),
  //     });
  //
  //     const payload = (await response.json()) as { error?: string; checkoutUrl?: string };
  //
  //     if (response.status === 401) {
  //       window.location.href = "/";
  //       return;
  //     }
  //
  //     if (!response.ok || !payload.checkoutUrl) {
  //       toast.error(payload.error ?? "Failed to initialize payment.");
  //       return;
  //     }
  //
  //     window.location.href = payload.checkoutUrl;
  //   });
  // }; // Commented out - purchase feature skipped

  return (
    <>
      <EmployerDashboardShell
        toolbar={
          <EmployerAdsToolbar
            subscription={subscription}
            searchValue={searchValue}
            onSearchChange={setSearchValue}
            sortValue={sortValue}
            onSortChange={setSortValue}
            agentFilter={agentFilter}
            onAgentFilterChange={setAgentFilter}
            showDrafts={showDrafts}
            onShowDraftsChange={setShowDrafts}
            stats={stats}
            onCreateDraft={openCreateEditor}
          // onOpenPurchase={() => setPurchaseOpen(true)} // Commented out - purchase feature skipped
          />
        }
      >
        <EmployerAdsGrid
          postings={visiblePostings}
          loading={loading}
          onDelete={deletePosting}
          onEdit={openEditEditor}
          onPublish={publishPosting}
          onRenew={renewPosting}
          onClose={closePosting}
          onViewCandidates={openViewCandidates}
          onViewPosting={openViewPosting}
        />
      </EmployerDashboardShell>

      {editorOpen ? (
        <EmployerJobPostingEditor
          key={`${editorMode}-${editingPostingId ?? "new"}`}
          open={editorOpen}
          mode={editorMode}
          initialPosting={editorMode === "edit" ? currentEditingPosting : null}
          submitting={submitting}
          error={editorError}
          onClose={closeEditor}
          onSubmit={savePosting}
          onPublish={handlePublish}
        />
      ) : null}

      {candidatesModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={closeCandidatesModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="candidates-modal-title"
        >
          <div
            className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4" dir="rtl">
              <div className="min-w-0 flex-1">
                <h2 id="candidates-modal-title" className="text-lg font-semibold text-slate-900 truncate">
                  {tCand("modalTitle", {
                    jobTitle: candidatesModalJobTitle || tCand("modalJobFallback"),
                  })}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeCandidatesModal}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label={tCand("ariaCloseModal")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 px-5 py-4 flex flex-col">
              <div className="flex w-full justify-end">
                <div
                  className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1"
                  role="group"
                  aria-label="Candidate list type"
                  dir="rtl"
                >
                  <button
                    type="button"
                    aria-pressed={candidatesModalSource === "matched"}
                    onClick={() => setCandidatesModalSource("matched")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${candidatesModalSource === "matched"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    {tCand("tabSystemRecommendations")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={candidatesModalSource === "applied"}
                    onClick={() => setCandidatesModalSource("applied")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${candidatesModalSource === "applied"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    {tCand("tabApplications")}
                  </button>
                </div>
              </div>
              <div className="mt-2 flex-1 min-h-0 overflow-y-auto">
                {candidatesModalLoading ? (
                  <ul className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <li
                        key={i}
                        className="flex items-center gap-8 rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3 animate-pulse"
                      >
                        <div className="h-11 w-11 shrink-0 rounded-full bg-slate-200" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="h-4 w-32 rounded bg-slate-200" />
                          <div className="relative h-2 w-full max-w-[140px] overflow-visible">
                            <div className="absolute left-0 top-0 h-full w-1/3 rounded-full bg-slate-200" />
                            <div className="absolute left-1/3 top-0 h-full w-1/3 rounded-full bg-slate-200" />
                            <div className="absolute left-2/3 top-0 h-full w-1/3 rounded-full bg-slate-200" />
                          </div>
                        </div>
                        <div className="h-9 w-9 shrink-0 rounded-full bg-slate-200" />
                      </li>
                    ))}
                  </ul>
                ) : candidatesModalList.length === 0 ? (
                  <p className="text-sm text-center text-slate-500 py-6" dir="rtl">
                    {candidatesModalSource === "matched"
                      ? tCand("emptyModalMatched")
                      : tCand("emptyModalApplied")}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {candidatesModalList.map((c) => {
                      const matchPercent = Math.max(0, Math.min(100, c.fitPercent));
                      let circleBorderColor = "#02A391";
                      if (matchPercent <= 33.33) {
                        circleBorderColor = "#FF98BD";
                      } else if (matchPercent <= 66.66) {
                        circleBorderColor = "#FFB561";
                      }
                      return (
                        <li
                          key={c.candidateId}
                          dir="rtl"
                          className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.08)] transition"
                        >
                          <div className="absolute inset-0 bg-gradient-to-l from-slate-50/70 via-white to-white" aria-hidden />
                          <div className="relative flex items-start gap-3 px-4 pt-4 pb-3">
                            <div className="h-11 w-11 shrink-0 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shadow-sm">
                              {c.profilePictureUrl ? (
                                <img
                                  src={c.profilePictureUrl}
                                  alt={c.candidateName}
                                  className="h-full w-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).style.display = "none";
                                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                                  }}
                                />
                              ) : null}
                              <div
                                className={`h-full w-full rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] flex items-center justify-center text-sm font-semibold text-slate-700 ${c.profilePictureUrl ? "hidden" : ""}`}
                              >
                                {getInitials(c.candidateName)}
                              </div>
                            </div>

                            <div className="min-w-0 flex-1 text-right">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center justify-start gap-2">
                                    <p className="truncate text-sm font-semibold text-slate-900">{c.candidateName}</p>
                                    {c.rejected ? (
                                      <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                                        {tCand("rejected")}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="mt-1 flex flex-wrap justify-end gap-1.5">
                                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                      {formatExperience(c.experienceMonths ?? null)}
                                    </span>
                                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                      {tCand("expectedSalary", {
                                        amount: formatCurrency(c.totalSalaryExpectation ?? null),
                                      })}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex shrink-0 flex-col items-end gap-2">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openMessageComposer(c.candidateId, c.candidateName)}
                                      disabled={messagingCandidateId === c.candidateId || Boolean(c.hasConversation)}
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                                      aria-label={tCand("ariaMessageCandidate")}
                                      title={
                                        c.hasConversation
                                          ? tCand("titleAlreadyMessaged")
                                          : tCand("ariaMessageCandidate")
                                      }
                                    >
                                      {messagingCandidateId === c.candidateId ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <MessageSquare className="h-4 w-4" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openCandidateProfileModal(c.candidateId)}
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                                      aria-label={tCand("ariaViewProfile")}
                                      title={tCand("ariaViewProfile")}
                                    >
                                      <ExternalLink className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="relative px-4 pb-4">
                            <div className="relative h-2 w-full overflow-visible">
                              <div
                                className="absolute left-0 top-0 h-full bg-[#FF98BD] rounded-full"
                                style={{ width: "calc(33.33% - 2px)" }}
                              />
                              <div
                                className="absolute left-0 top-0 h-full bg-[#FFB561] rounded-full"
                                style={{
                                  left: "calc(33.33% + 2px)",
                                  width: "calc(33.33% - 4px)",
                                }}
                              />
                              <div
                                className="absolute left-0 top-0 h-full bg-[#02A391] rounded-full"
                                style={{
                                  left: "calc(66.66% + 2px)",
                                  width: "calc(33.34% - 2px)",
                                }}
                              />
                              <div
                                className="absolute top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-2 shadow-md transition-all duration-300 z-10"
                                style={{
                                  left: `calc(${matchPercent}% - 8px)`,
                                  borderColor: circleBorderColor,
                                }}
                              />
                            </div>
                            <div className="mt-2 w-full text-right">
                              <span className="text-xs font-semibold text-slate-700">
                                {tCand("matchPercentInline", { percent: matchPercent })}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {candidateProfileModalOpen && candidateProfileModalCandidateId ? (
        <EmployerCandidateProfileModal
          open={candidateProfileModalOpen}
          onClose={closeCandidateProfileModal}
          candidateId={candidateProfileModalCandidateId}
          overlayZClass="z-[60]"
          jobId={candidatesModalJobId}
          jobTitle={candidatesModalJobTitle}
          onRejectionRecorded={() => setCandidatesModalRefresh((n) => n + 1)}
        />
      ) : null}

      <EmployerJobPostingViewModal
        open={Boolean(currentViewingPosting)}
        posting={currentViewingPosting}
        onClose={closeViewPosting}
      />

      {/* Purchase modal commented out - purchase feature skipped
      {purchaseOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
            <h2 className="text-lg font-semibold">Purchase posting package</h2>
            <p className="mt-1 text-sm text-slate-600">
              Jobs go live only after payment through Stripe. Draft postings remain free.
            </p>

            <label className="mt-4 block text-sm font-medium text-slate-700">
              Posting quota
              <select
                value={packagePostings}
                onChange={(event) => setPackagePostings(Number(event.target.value))}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              >
                <option value={3}>3 postings</option>
                <option value={5}>5 postings</option>
                <option value={10}>10 postings</option>
              </select>
            </label>

            <label className="mt-4 block text-sm font-medium text-slate-700">
              Posting duration
              <select
                value={packageDuration}
                onChange={(event) => setPackageDuration(Number(event.target.value) as 2 | 4)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              >
                <option value={2}>2 weeks</option>
                <option value={4}>4 weeks</option>
              </select>
            </label>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPurchaseOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={purchasePostings}
                disabled={submitting}
                className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? "Processing..." : "Proceed to payment"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      */}

      {publishConfirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
            <div className="flex flex-col items-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-blue-500">
                <Rocket className="h-8 w-8 text-white" />
              </div>
              <h2 className="mt-4 text-center text-lg font-semibold">Are You Sure You Want To Publish The Job Posting?</h2>
              <p className="mt-2 text-center text-sm text-slate-600">
                Once published, it will be visible to candidates and go live automatically.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPublishConfirmOpen(false);
                  setPostingToPublish(null);
                }}
                className="rounded-xl border border-[#2146f5] bg-white px-4 py-2 text-sm font-semibold text-[#2146f5] cursor-pointer"
              >
                Go back to editing
              </button>
              <button
                type="button"
                onClick={confirmPublishPosting}
                disabled={submitting}
                className="inline-flex min-w-[90px] min-h-[40px] items-center justify-center rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Yes, publish"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteConfirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
            <div className="flex flex-col items-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-red-400 to-pink-500">
                <Trash2 className="h-8 w-8 text-white" />
              </div>
              <h2 className="mt-4 text-center text-lg font-semibold">Are You Sure You Want To Delete The Job Posting?</h2>
              <p className="mt-2 text-center text-sm text-slate-600">
                This action cannot be undone.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  setPostingToDelete(null);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeletePosting}
                disabled={submitting}
                className="inline-flex min-w-[90px] min-h-[40px] items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <EmployerMessageComposerModal
        open={composerOpen}
        onClose={() => {
          setComposerOpen(false);
          setComposerCandidate(null);
        }}
        candidateName={composerCandidate?.name ?? tCand("candidateFallbackName")}
        onSend={sendComposerMessage}
      />
    </>
  );
}
