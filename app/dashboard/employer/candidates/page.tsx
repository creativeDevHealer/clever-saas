"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import {
  type EmployerCandidateRow,
  type EmployerCandidateStage,
} from "../components/EmployerCandidatesTable";
import EmployerCandidatesGrid from "../components/EmployerCandidatesGrid";
import EmployerCandidatesToolbar from "../components/EmployerCandidatesToolbar";
import EmployerDashboardShell from "../components/EmployerDashboardShell";
import { EmployerCandidateProfileModal } from "../components/EmployerCandidateProfileModal";
import EmployerMessageComposerModal from "../components/EmployerMessageComposerModal";
import EmployerJobPostingViewModal from "../components/EmployerJobPostingViewModal";
import { type EmployerAgentFilter, type EmployerAgentType } from "../components/ads-types";

type CandidateSort = "match" | "recent" | "name";
type CandidateStageFilter = "all" | "new" | "contacted" | "interview" | "hired";
type PipelineStageApi = "NEW" | "CONTACTED" | "INTERVIEW" | "HIRED";

type CandidateRowWithMeta = EmployerCandidateRow & {
  candidateId: string;
  jobId: string;
  updatedAtTs: number;
  profilePictureUrl: string | null;
  hasConversation?: boolean;
  rejected?: boolean;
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

function getInitial(name: string) {
  const first = name.trim().split(/\s+/).filter(Boolean)[0] ?? "";
  return first ? first.slice(0, 1).toUpperCase() : "U";
}

export default function EmployerCandidatesPage() {
  const t = useTranslations("employerCandidates");
  const locale = useLocale();
  const router = useRouter();
  const [rows, setRows] = useState<CandidateRowWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState<CandidateSort>("match");
  const [stageFilter, setStageFilter] = useState<CandidateStageFilter>("all");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [candidateDetails, setCandidateDetails] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [processingMessageId, setProcessingMessageId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerRowId, setComposerRowId] = useState<string | null>(null);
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

  const fetchRows = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (searchValue.trim()) {
        params.set("q", searchValue.trim());
      }
      if (stageFilter !== "all") {
        params.set("stage", stageFilter);
      }
      if (agentFilter !== "all") {
        params.set("agentType", agentFilter);
      }

      const response = await fetch(`/api/employer/candidates?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        error?: string;
        candidates?: Array<{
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
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.candidates) {
        setError(payload.error ?? t("errorPipelineLoad"));
        return;
      }

      const formatter = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-GB", {
        dateStyle: "short",
        timeStyle: "short",
      });

      setRows(
        payload.candidates.map((candidate) => ({
          id: candidate.applicationId,
          candidateId: candidate.candidateId,
          fullName: candidate.candidateName,
          targetRole: candidate.candidateEmail ?? t("candidateFallbackName"),
          postedFor: candidate.jobTitle,
          fitPercent: candidate.fitPercent,
          stage: mapStage(candidate.stage),
          lastActivity: formatter.format(new Date(candidate.updatedAt)),
          agentType: mapAgentType(candidate.agentType),
          profilePictureUrl: (candidate as any).profilePictureUrl ?? null,
          jobId: candidate.jobId,
          updatedAtTs: new Date(candidate.updatedAt).getTime(),
          hasConversation: candidate.hasConversation ?? false,
          rejected: candidate.rejected ?? false,
        })),
      );
    } catch {
      setError(t("errorNetworkCandidates"));
    } finally {
      setLoading(false);
    }
  }, [searchValue, stageFilter, agentFilter, locale, t]);

  useEffect(() => {
    void fetchRows();
  }, [fetchRows]);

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

  const viewCandidateDetails = async (candidateId: string, jobId: string) => {
    setSelectedCandidateId(candidateId);
    setDetailsModalOpen(true);
    setLoadingDetails(true);
    setError("");

    try {
      const qs = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
      const response = await fetch(`/api/employer/candidates/${candidateId}${qs}`, {
        cache: "no-store",
      });

      const payload = (await response.json()) as {
        error?: string;
        candidate?: any;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.candidate) {
        setError(payload.error ?? t("errorDetailsLoad"));
        return;
      }

      setCandidateDetails(payload.candidate);
    } catch {
      setError(t("errorNetworkDetails"));
    } finally {
      setLoadingDetails(false);
    }
  };

  const messageCandidate = (id: string) => {
    if (updating || processingMessageId) return;
    const row = rows.find((item) => item.id === id);
    if (!row) return;
    setComposerRowId(id);
    setComposerOpen(true);
  };

  return (
    <EmployerDashboardShell
      toolbar={
        <EmployerCandidatesToolbar
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          sortValue={sortValue}
          onSortChange={setSortValue}
          stageFilter={stageFilter}
          onStageFilterChange={setStageFilter}
          agentFilter={agentFilter}
          onAgentFilterChange={setAgentFilter}
          stats={stats}
        />
      }
    >
      {error ? (
        <div className="px-6 pt-6">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        </div>
      ) : null}

      <EmployerCandidatesGrid
        candidates={filteredRows}
        loading={loading}
        onAdvanceStage={advanceStage}
        onMessage={messageCandidate}
        onViewDetails={viewCandidateDetails}
        onViewJob={openViewPosting}
        processingMessageId={processingMessageId}
      />

      <EmployerMessageComposerModal
        open={composerOpen}
        onClose={() => {
          setComposerOpen(false);
          setComposerRowId(null);
        }}
        candidateName={rows.find((r) => r.id === composerRowId)?.fullName ?? t("candidateFallbackName")}
        onSend={async (message) => {
          if (updating || processingMessageId) return;
          const row = rows.find((r) => r.id === composerRowId);
          if (!row) return;

          setProcessingMessageId(row.id);
          setUpdating(true);
          setError("");

          try {
            const response = await fetch("/api/conversations", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                candidateId: row.candidateId,
                jobId: row.jobId,
                initialMessage: message,
              }),
            });

            const payload = (await response.json()) as { error?: string; conversation?: { id: string } };

            if (response.status === 401) {
              window.location.href = "/";
              return;
            }

            if (!response.ok || !payload.conversation?.id) {
              setError(payload.error ?? t("errorSendMessage"));
              return;
            }

            router.push(`/dashboard/employer/messages?conversation=${payload.conversation.id}`);
          } catch {
            setError(t("errorNetworkSendMessage"));
          } finally {
            setUpdating(false);
            setProcessingMessageId(null);
          }
        }}
      />

      <EmployerJobPostingViewModal
        open={Boolean(viewPostingId)}
        posting={viewPostingData}
        loading={viewPostingLoading}
        onClose={closeViewPosting}
      />

      {detailsModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="flex h-full max-h-[90vh] w-full max-w-4xl flex-col rounded-[32px] bg-white text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] overflow-hidden">
            <div
              className="flex items-start justify-between gap-4 border-b border-slate-200 p-6 flex-shrink-0"
              dir="rtl"
            >
              <div className="flex-1 text-right">
                <h2 className="text-xl font-semibold">{t("detailModalTitle")}</h2>
                {loadingDetails ? (
                  <div className="mt-1 h-4 w-32 rounded bg-slate-200 animate-pulse" />
                ) : (
                  <p className="mt-1 text-sm text-slate-600">
                    {candidateDetails?.fullName ?? ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailsModalOpen(false);
                  setSelectedCandidateId(null);
                  setCandidateDetails(null);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer flex-shrink-0"
                aria-label={t("ariaCloseModal")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 min-h-0">
              {loadingDetails ? (
                <div
                  className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse"
                  dir="rtl"
                >
                  <div className="h-6 w-40 rounded bg-slate-200 mb-3" />
                  <div className="h-4 w-56 rounded bg-slate-200 mb-4" />
                  <div className="h-2 w-full max-w-[200px] rounded bg-slate-200 mb-2" />
                  <div className="h-4 w-20 rounded bg-slate-200" />
                </div>
              ) : candidateDetails ? (
                <div className="space-y-6" dir="rtl">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-start gap-4">
                      <div className="h-16 w-16 rounded-full overflow-hidden border-2 border-slate-200 flex-shrink-0 bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff]">
                        {candidateDetails.profilePictureUrl ? (
                          <img
                            src={candidateDetails.profilePictureUrl}
                            alt={candidateDetails.fullName}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                              target.nextElementSibling?.classList.remove("hidden");
                              target.nextElementSibling?.classList.add("flex");
                            }}
                          />
                        ) : null}
                        <div className={`h-full w-full items-center justify-center text-xl font-semibold text-slate-700 ${candidateDetails.profilePictureUrl ? "hidden" : "flex"}`}>
                          {getInitial(candidateDetails.fullName)}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-slate-900">{candidateDetails.fullName}</h3>
                        {candidateDetails.appliedFor ? (
                          <p className="mt-1 text-sm text-slate-600">
                            {t("appliedFor", { job: candidateDetails.appliedFor })}
                          </p>
                        ) : null}
                        {candidateDetails.fitPercent != null ? (
                          <div className="mt-4">
                            <div className="relative h-2 w-full max-w-[400px] overflow-visible">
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
                                className="absolute top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-2 shadow-md z-10"
                                style={{
                                  left: `calc(${Math.max(0, Math.min(100, candidateDetails.fitPercent))}% - 8px)`,
                                  borderColor:
                                    candidateDetails.fitPercent <= 33.33
                                      ? "#FF98BD"
                                      : candidateDetails.fitPercent <= 66.66
                                        ? "#FFB561"
                                        : "#02A391",
                                }}
                              />
                            </div>
                            <p className="mt-1.5 text-sm font-semibold text-slate-700">
                              {t("matchLabel", { percent: candidateDetails.fitPercent })}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {candidateDetails.applicationNote ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">{t("applicationNoteTitle")}</h3>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{candidateDetails.applicationNote}</p>
                    </div>
                  ) : null}

                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => {
                        const id = (candidateDetails?.id as string | undefined) ?? selectedCandidateId ?? null;
                        if (!id) {
                          setError(t("errorMissingPublicProfileId"));
                          return;
                        }
                        openPublicProfileModal(id);
                      }}
                      className="inline-flex items-center justify-center rounded-full bg-[#2146f5] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1a3bda] transition-colors cursor-pointer"
                    >
                      {t("viewPublicProfile")}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <EmployerCandidateProfileModal
        open={publicProfileModalOpen}
        onClose={closePublicProfileModal}
        candidateId={publicProfileModalCandidateId}
        overlayZClass="z-[60]"
        jobId={rows.find((r) => r.candidateId === publicProfileModalCandidateId)?.jobId ?? null}
        jobTitle={rows.find((r) => r.candidateId === publicProfileModalCandidateId)?.postedFor ?? null}
        onRejectionRecorded={fetchRows}
      />
    </EmployerDashboardShell>
  );
}
