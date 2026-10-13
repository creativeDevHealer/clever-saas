"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  type EmployerCandidateRow,
  type EmployerCandidateStage,
} from "../components/EmployerCandidatesTable";
import EmployerCandidatesGrid from "../components/EmployerCandidatesGrid";
import EmployerCandidatesToolbar from "../components/EmployerCandidatesToolbar";
import DashboardToolbarSlot from "../../components/DashboardToolbarSlot";
import { invalidateCachedJson, useCachedJson } from "../../components/use-cached-json";
import { useDebouncedValue } from "../../components/use-debounced-value";
import EmployerJobPostingViewModal from "../components/EmployerJobPostingViewModal";
import { type EmployerAgentFilter, type EmployerAgentType } from "../components/ads-types";

const EmployerCandidateProfileModal = dynamic(
  () =>
    import("../components/EmployerCandidateProfileModal").then((m) => m.EmployerCandidateProfileModal),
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

type CandidateSort = "match" | "recent" | "name";
type CandidateStageFilter = "all" | "new" | "contacted" | "interview" | "hired";
type CandidateSource = "applied" | "invited";
type PipelineStageApi = "NEW" | "CONTACTED" | "INTERVIEW" | "HIRED";

type ApiCandidate = {
  applicationId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string | null;
  agentType?: string | null;
  jobId: string;
  jobTitle: string;
  stage: PipelineStageApi;
  fitPercent: number;
  updatedAt: string;
  hasConversation?: boolean;
  rejected?: boolean;
  applied?: boolean;
  invited?: boolean;
  notRelevant?: boolean;
  note?: string | null;
  profilePictureUrl?: string | null;
};

/** Load failure whose message is shown as-is (vs. a network failure). */
class CandidatesLoadError extends Error {}
/** 401: the page is already redirecting; show nothing. */
class CandidatesUnauthorizedError extends Error {}

const CANDIDATES_ENDPOINT = "/api/employer/candidates";

type CandidateRowWithMeta = EmployerCandidateRow & {
  candidateId: string;
  jobId: string;
  updatedAtTs: number;
  profilePictureUrl: string | null;
  hasConversation?: boolean;
  rejected?: boolean;
  note?: string | null;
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

function mapStage(value: PipelineStageApi): EmployerCandidateStage {
  if (value === "CONTACTED") return "contacted";
  if (value === "INTERVIEW") return "interview";
  if (value === "HIRED") return "hired";
  return "new";
}

function toApiStage(value: EmployerCandidateStage): PipelineStageApi {
  if (value === "contacted") return "CONTACTED";
  if (value === "interview") return "INTERVIEW";
  if (value === "hired") return "HIRED";
  return "NEW";
}

const stageOrder: EmployerCandidateStage[] = ["new", "contacted", "interview", "hired"];

export default function EmployerCandidatesPage() {
  const t = useTranslations("employerCandidates");
  const locale = useLocale();
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState<CandidateSort>("match");
  const [stageFilter, setStageFilter] = useState<CandidateStageFilter>("all");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [source, setSource] = useState<CandidateSource>("applied");
  const [publicProfileModalOpen, setPublicProfileModalOpen] = useState(false);
  const [publicProfileModalCandidateId, setPublicProfileModalCandidateId] = useState<string | null>(null);
  const [viewPostingId, setViewPostingId] = useState<string | null>(null);
  const [viewPostingLoading, setViewPostingLoading] = useState(false);
  const [viewPostingData, setViewPostingData] = useState<any>(null);

  const openPublicProfileModal = useCallback((candidateId: string) => {
    setPublicProfileModalCandidateId(candidateId);
    setPublicProfileModalOpen(true);
  }, []);

  const closePublicProfileModal = useCallback(() => {
    setPublicProfileModalOpen(false);
    setPublicProfileModalCandidateId(null);
  }, []);

  const mapStatus = (value: string) => {
    if (value === "LIVE") return "live";
    if (value === "CLOSED") return "closed";
    if (value === "EXPIRED") return "expired";
    if (value === "PENDING_PAYMENT") return "pending_payment";
    return "draft";
  };

  const mapJobAgentType = useCallback((value: string | null | undefined) => {
    const normalized = value?.toLowerCase().trim() ?? "";
    if (normalized.includes("frontline")) return "frontline";
    if (normalized.includes("retail")) return "retail_floor";
    if (normalized.includes("hybrid")) return "hybrid";
    if (normalized.includes("field")) return "field";
    if (normalized.includes("manager")) return "manager";
    return "phone";
  }, []);

  const openViewPosting = useCallback((jobId: string) => {
    setViewPostingId(jobId);
  }, []);

  const closeViewPosting = useCallback(() => {
    setViewPostingId(null);
    setViewPostingData(null);
    setViewPostingLoading(false);
  }, []);

  useEffect(() => {
    if (!viewPostingId) return;
    let active = true;
    setViewPostingLoading(true);
    setViewPostingData(null);

    fetch(`/api/jobs/${viewPostingId}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: { error?: string; job?: any }) => {
        if (!active) return;
        setViewPostingLoading(false);
        if (!payload.job) {
          setViewPostingData(null);
          return;
        }
        const job = payload.job;
        setViewPostingData({
          id: job.id,
          title: job.title,
          iconUrl: job.employer?.logoUrl ?? null,
          description: job.description ?? null,
          requiredExperience: job.requiredExperience ?? job.experienceBracket ?? null,
          adVisibility: job.adVisibility ?? (job.anonymous ? "Anonymous" : "Public"),
          adDuration: job.adDuration ?? null,
          keyResponsibilities: job.keyResponsibilities ?? null,
          minimumRequirements: job.minimumRequirements ?? null,
          jobRegion: job.jobRegion ?? null,
          workLocation: job.workLocation ?? null,
          salesInteractionFormat: job.salesInteractionFormat ?? null,
          employmentScope: job.employmentScope ?? null,
          daysWorkingHoursRange: job.daysWorkingHoursRange ?? null,
          languagesRequired: job.languagesRequired ?? null,
          employmentType: job.employmentType ?? null,
          productsServicesSold: job.productsServicesSold ?? null,
          customerTypes: job.customerTypes ?? null,
          leadOrigin: job.leadOrigin ?? null,
          averageTenureSalesReps: job.averageTenureSalesReps ?? null,
          averageDealSize: job.averageDealSize ?? null,
          baseSalary: job.baseSalary ?? null,
          averageTotalCompensation: job.averageTotalCompensation ?? null,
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
          agentType: mapJobAgentType(job.agentType),
          rawAgentType: job.agentType ?? null,
          availability: job.availability ?? null,
          leadTypes: job.leadTypes ?? null,
          employmentExtent: job.employmentExtent ?? null,
          geographicFocus: job.geographicFocus ?? null,
          languages: job.languages ?? null,
          experienceBracket: job.experienceBracket ?? null,
          totalSalary: job.totalSalary ?? null,
          city: job.city ?? null,
          positionScope: job.positionScope ?? null,
          interactionType: job.interactionType ?? null,
          optionalFieldsJson: job.optionalFieldsJson ?? null,
          mandatoryCount: job.mandatoryCriteriaCount ?? job.mandatoryCount ?? 0,
          completenessScore:
            job.completenessScore ?? job.mandatoryCriteriaCount ?? job.mandatoryCount ?? 0,
          missingMandatoryCriteria: job.missingMandatoryCriteria ?? [],
          applicants: Array.isArray(job.applications) ? job.applications.length : (job.applicantsCount ?? 0),
          createdAt: job.createdAt,
          publishedAt: job.publishedAt ?? null,
          expiresAt: job.expiresAt ?? null,
          status: mapStatus(job.status),
          editorMode: (job.editorMode ?? null) as any,
        });
      })
      .catch(() => {
        if (!active) return;
        setViewPostingLoading(false);
        setViewPostingData(null);
      });

    return () => {
      active = false;
    };
  }, [mapJobAgentType, viewPostingId]);

  // Debounced so typing doesn't fire a request per keystroke; the cache
  // hook ignores out-of-order responses and aborts superseded requests.
  const debouncedSearch = useDebouncedValue(searchValue.trim(), 300);
  const candidatesUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set("source", source);
    if (debouncedSearch) {
      params.set("q", debouncedSearch);
    }
    if (stageFilter !== "all") {
      params.set("stage", stageFilter);
    }
    if (agentFilter !== "all") {
      params.set("agentType", agentFilter);
    }
    return `${CANDIDATES_ENDPOINT}?${params.toString()}`;
  }, [debouncedSearch, stageFilter, agentFilter, source]);

  const {
    data: apiCandidates,
    error: loadError,
    loading,
    refresh: refreshCandidates,
  } = useCachedJson<ApiCandidate[]>(candidatesUrl, {
    abortOnChange: true,
    fetcher: async (url, signal) => {
      const response = await fetch(url, { cache: "no-store", signal });
      const payload = (await response.json()) as {
        error?: string;
        candidates?: ApiCandidate[];
      };

      if (response.status === 401) {
        window.location.href = "/";
        throw new CandidatesUnauthorizedError();
      }

      if (!response.ok || !payload.candidates) {
        throw new CandidatesLoadError(payload.error ?? t("errorPipelineLoad"));
      }
      return payload.candidates;
    },
  });

  const loadErrorMessage =
    !loadError ||
    loadError instanceof CandidatesUnauthorizedError ||
    (loadError instanceof DOMException && loadError.name === "AbortError")
      ? ""
      : loadError instanceof CandidatesLoadError
        ? loadError.message
        : t("errorNetworkCandidates");

  const rows = useMemo<CandidateRowWithMeta[]>(() => {
    if (!apiCandidates) return [];
    const formatter = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-GB", {
      dateStyle: "short",
      timeStyle: "short",
    });
    return apiCandidates.map((candidate) => ({
      id: candidate.applicationId,
      candidateId: candidate.candidateId,
      fullName: candidate.candidateName,
      targetRole: candidate.candidateEmail ?? t("candidateFallbackName"),
      postedFor: candidate.jobTitle,
      fitPercent: candidate.fitPercent,
      stage: mapStage(candidate.stage),
      lastActivity: formatter.format(new Date(candidate.updatedAt)),
      agentType: mapAgentType(candidate.agentType),
      profilePictureUrl: candidate.profilePictureUrl ?? null,
      jobId: candidate.jobId,
      updatedAtTs: new Date(candidate.updatedAt).getTime(),
      hasConversation: candidate.hasConversation ?? false,
      rejected: candidate.rejected ?? false,
      applied: candidate.applied ?? false,
      invited: candidate.invited ?? false,
      notRelevant: candidate.notRelevant ?? false,
      note: candidate.note ?? null,
    }));
  }, [apiCandidates, locale, t]);

  // After a mutation: reload the visible list (awaitable), and mark every
  // other cached filter combination stale.
  const fetchRows = useCallback(async () => {
    setError("");
    invalidateCachedJson(CANDIDATES_ENDPOINT, { exceptUrl: candidatesUrl });
    await refreshCandidates();
  }, [candidatesUrl, refreshCandidates]);

  const stats = useMemo(
    () => ({
      total: rows.length,
      newCount: rows.filter((row) => row.stage === "new").length,
    }),
    [rows],
  );

  const filteredRows = useMemo(() => {
    const list = [...rows];
    if (sortValue === "name") {
      return list.sort((a, b) =>
        (a.fullName ?? "").localeCompare(b.fullName ?? "", undefined, { sensitivity: "base" }),
      );
    }
    if (sortValue === "recent") {
      return list.sort((a, b) => (b.updatedAtTs ?? 0) - (a.updatedAtTs ?? 0));
    }
    // match (best match first)
    return list.sort((a, b) => (b.fitPercent ?? 0) - (a.fitPercent ?? 0));
  }, [rows, sortValue]);

  const advanceStage = (id: string) => {
    if (updating) {
      return;
    }

    const row = rows.find((item) => item.id === id);
    if (!row) {
      return;
    }

    const currentIndex = stageOrder.indexOf(row.stage);
    if (currentIndex === stageOrder.length - 1) {
      return;
    }

    const nextStage = stageOrder[currentIndex + 1];

    setUpdating(true);
    setError("");

    void (async () => {
      try {
        const response = await fetch("/api/employer/candidates", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            applicationId: row.id,
            stage: toApiStage(nextStage),
          }),
        });

        const payload = (await response.json()) as { error?: string };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok) {
          setError(payload.error ?? t("errorStageUpdate"));
          return;
        }

        await fetchRows();
      } catch {
        setError(t("errorNetworkStage"));
      } finally {
        setUpdating(false);
      }
    })();
  };

  const openCandidateProfileFromCard = useCallback((candidateId: string) => {
    openPublicProfileModal(candidateId);
  }, [openPublicProfileModal]);

  return (
    <>
      <DashboardToolbarSlot>
        <EmployerCandidatesToolbar
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          sortValue={sortValue}
          onSortChange={setSortValue}
          stageFilter={stageFilter}
          onStageFilterChange={setStageFilter}
          agentFilter={agentFilter}
          onAgentFilterChange={setAgentFilter}
          source={source}
          onSourceChange={setSource}
          stats={stats}
        />
      </DashboardToolbarSlot>
      {error || loadErrorMessage ? (
        <div className="px-6 pt-6">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error || loadErrorMessage}
          </div>
        </div>
      ) : null}

      <EmployerCandidatesGrid
        candidates={filteredRows}
        loading={loading}
        onAdvanceStage={advanceStage}
        onViewDetails={openCandidateProfileFromCard}
        onViewJob={openViewPosting}
      />

      <EmployerJobPostingViewModal
        open={Boolean(viewPostingId)}
        posting={viewPostingData}
        loading={viewPostingLoading}
        onClose={closeViewPosting}
      />

      {publicProfileModalOpen && publicProfileModalCandidateId ? (
        <EmployerCandidateProfileModal
          open={publicProfileModalOpen}
          onClose={closePublicProfileModal}
          candidateId={publicProfileModalCandidateId}
          overlayZClass="z-[60]"
          jobId={rows.find((r) => r.candidateId === publicProfileModalCandidateId)?.jobId ?? null}
          jobTitle={rows.find((r) => r.candidateId === publicProfileModalCandidateId)?.postedFor ?? null}
          onRejectionRecorded={fetchRows}
        />
      ) : null}
    </>
  );
}
