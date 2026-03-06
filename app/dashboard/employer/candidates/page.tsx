"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import {
  EMPLOYMENT_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  AVAILABILITY_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
} from "@/lib/matching-criteria";

import {
  type EmployerCandidateRow,
  type EmployerCandidateStage,
} from "../components/EmployerCandidatesTable";
import EmployerCandidatesGrid from "../components/EmployerCandidatesGrid";
import EmployerCandidatesToolbar from "../components/EmployerCandidatesToolbar";
import EmployerDashboardShell from "../components/EmployerDashboardShell";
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
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.candidates) {
        setError(payload.error ?? "Failed to load candidate pipeline.");
        return;
      }

      const formatter = new Intl.DateTimeFormat("en-GB", {
        dateStyle: "short",
        timeStyle: "short",
      });

      setRows(
        payload.candidates.map((candidate) => ({
          id: candidate.applicationId,
          candidateId: candidate.candidateId,
          fullName: candidate.candidateName,
          targetRole: candidate.candidateEmail ?? "Candidate",
          postedFor: candidate.jobTitle,
          fitPercent: candidate.fitPercent,
          stage: mapStage(candidate.stage),
          lastActivity: formatter.format(new Date(candidate.updatedAt)),
          agentType: mapAgentType(candidate.agentType),
          profilePictureUrl: (candidate as any).profilePictureUrl ?? null,
          jobId: candidate.jobId,
          updatedAtTs: new Date(candidate.updatedAt).getTime(),
          hasConversation: candidate.hasConversation ?? false,
        })),
      );
    } catch {
      setError("Unexpected network error while loading candidates.");
    } finally {
      setLoading(false);
    }
  }, [searchValue, stageFilter, agentFilter]);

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
    return [...rows].sort((a, b) => {
      if (sortValue === "name") {
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortValue === "recent") {
        return b.updatedAtTs - a.updatedAtTs;
      }
      return b.fitPercent - a.fitPercent;
    });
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
          setError(payload.error ?? "Failed to update candidate stage.");
          return;
        }

        await fetchRows();
      } catch {
        setError("Unexpected network error while updating stage.");
      } finally {
        setUpdating(false);
      }
    })();
  };

  const viewCandidateDetails = async (candidateId: string) => {
    setSelectedCandidateId(candidateId);
    setDetailsModalOpen(true);
    setLoadingDetails(true);
    setError("");

    try {
      const response = await fetch(`/api/employer/candidates/${candidateId}`, {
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
        setError(payload.error ?? "Failed to load candidate details.");
        return;
      }

      setCandidateDetails(payload.candidate);
    } catch {
      setError("Unexpected network error while loading candidate details.");
    } finally {
      setLoadingDetails(false);
    }
  };

  const messageCandidate = (id: string) => {
    if (updating || processingMessageId) {
      return;
    }

    const row = rows.find((item) => item.id === id);
    if (!row) {
      return;
    }

    setProcessingMessageId(id);
    setUpdating(true);
    setError("");

    void (async () => {
      try {
        const response = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidateId: row.candidateId,
            jobId: row.jobId,
            initialMessage: `Hi ${row.fullName}, we'd like to continue your process for "${row.postedFor}".`,
          }),
        });

        const payload = (await response.json()) as {
          error?: string;
          conversation?: { id: string };
        };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok) {
          setError(payload.error ?? "Failed to open conversation.");
          return;
        }

        router.push(`/dashboard/employer/messages?conversation=${payload.conversation?.id ?? ""}`);
      } catch {
        setError("Unexpected network error while opening conversation.");
      } finally {
        setUpdating(false);
        setProcessingMessageId(null);
      }
    })();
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
        processingMessageId={processingMessageId}
      />

      {detailsModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="flex h-full max-h-[90vh] w-full max-w-4xl flex-col rounded-[32px] bg-white text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-6 flex-shrink-0" dir="rtl">
              <div className="text-right flex-1">
                <h2 className="text-xl font-semibold">Candidate Details</h2>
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
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 min-h-0">
              {loadingDetails ? (
                <div className="space-y-6" dir="rtl">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse">
                    <div className="h-5 w-32 rounded bg-slate-200 mb-4" />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <div className="h-3 w-20 rounded bg-slate-200" />
                        <div className="h-4 w-40 rounded bg-slate-200" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-16 rounded bg-slate-200" />
                        <div className="h-4 w-48 rounded bg-slate-200" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-20 rounded bg-slate-200" />
                        <div className="h-4 w-36 rounded bg-slate-200" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-28 rounded bg-slate-200" />
                        <div className="h-4 w-32 rounded bg-slate-200" />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse">
                    <div className="h-5 w-24 rounded bg-slate-200 mb-4" />
                    <div className="space-y-2">
                      <div className="h-4 w-full rounded bg-slate-200" />
                      <div className="h-4 w-full rounded bg-slate-200" />
                      <div className="h-4 w-5/6 rounded bg-slate-200" />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse">
                    <div className="h-5 w-32 rounded bg-slate-200 mb-4" />
                    <div className="space-y-2">
                      <div className="h-4 w-full rounded bg-slate-200" />
                      <div className="h-4 w-full rounded bg-slate-200" />
                      <div className="h-4 w-4/5 rounded bg-slate-200" />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse">
                    <div className="h-5 w-28 rounded bg-slate-200 mb-4" />
                    <div className="space-y-4">
                      <div className="border-t border-slate-100 pt-4 space-y-2">
                        <div className="h-4 w-48 rounded bg-slate-200" />
                        <div className="h-3 w-32 rounded bg-slate-200" />
                        <div className="h-3 w-24 rounded bg-slate-200" />
                      </div>
                      <div className="border-t border-slate-100 pt-4 space-y-2">
                        <div className="h-4 w-40 rounded bg-slate-200" />
                        <div className="h-3 w-36 rounded bg-slate-200" />
                        <div className="h-3 w-28 rounded bg-slate-200" />
                      </div>
                    </div>
                  </div>
                </div>
              ) : candidateDetails ? (
                <div className="space-y-6" dir="rtl">
                  {/* Profile Header */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-start gap-4 mb-4">
                      {candidateDetails.profilePictureUrl ? (
                        <div className="h-16 w-16 rounded-full overflow-hidden border-2 border-slate-200 flex-shrink-0">
                          <img
                            src={candidateDetails.profilePictureUrl}
                            alt={candidateDetails.fullName}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                            }}
                          />
                        </div>
                      ) : null}
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-slate-900">{candidateDetails.fullName}</h3>
                        {candidateDetails.appliedFor ? (
                          <p className="mt-1 text-sm text-slate-600">Applied for: {candidateDetails.appliedFor}</p>
                        ) : null}
                        {candidateDetails.fitPercent ? (
                          <p className="mt-1 text-sm font-medium text-slate-700">Match: {candidateDetails.fitPercent}%</p>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Personal Information */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h3 className="text-base font-semibold text-slate-900 mb-4">Personal Information</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-medium text-slate-500">Full Name</p>
                        <p className="mt-1 text-sm text-slate-900">{candidateDetails.fullName}</p>
                      </div>
                      {candidateDetails.email ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Email</p>
                          <p className="mt-1 text-sm text-slate-900">{candidateDetails.email}</p>
                        </div>
                      ) : null}
                      {candidateDetails.phone ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Phone</p>
                          <p className="mt-1 text-sm text-slate-900">{candidateDetails.phone}</p>
                        </div>
                      ) : null}
                      {candidateDetails.residenceCity ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">City of Residence</p>
                          <p className="mt-1 text-sm text-slate-900">{candidateDetails.residenceCity}</p>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Job Preferences */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h3 className="text-base font-semibold text-slate-900 mb-4">Job Preferences</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {candidateDetails.agentType ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Sales Interaction Format</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {parseMultiSelect(candidateDetails.agentType)
                              .map((val) => {
                                const option = SALES_INTERACTION_FORMAT_OPTIONS.find((opt) => opt.value === val);
                                return option?.label ?? val;
                              })
                              .join(", ") || "-"}
                          </p>
                        </div>
                      ) : null}
                      {candidateDetails.employmentType ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Employment Type</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {EMPLOYMENT_TYPE_OPTIONS.find((opt) => opt.value === candidateDetails.employmentType)?.label ?? candidateDetails.employmentType}
                          </p>
                        </div>
                      ) : null}
                      {candidateDetails.employmentScope ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Employment Scope</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {parseMultiSelect(candidateDetails.employmentScope)
                              .map((val) => {
                                const option = EMPLOYMENT_SCOPE_OPTIONS.find((opt) => opt.value === val);
                                return option?.label ?? val;
                              })
                              .join(", ") || "-"}
                          </p>
                        </div>
                      ) : null}
                      {candidateDetails.jobRegion ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Job Region</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {parseMultiSelect(candidateDetails.jobRegion)
                              .map((val) => {
                                const option = JOB_REGION_OPTIONS.find((opt) => opt.value === val);
                                return option?.label ?? val;
                              })
                              .join(", ") || "-"}
                          </p>
                        </div>
                      ) : null}
                      {candidateDetails.availability ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Availability</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {AVAILABILITY_OPTIONS.find((opt) => opt.value === candidateDetails.availability)?.label ?? candidateDetails.availability}
                          </p>
                        </div>
                      ) : null}
                      {candidateDetails.leadTypes ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Lead Types</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {parseMultiSelect(candidateDetails.leadTypes)
                              .map((val) => {
                                const option = LEAD_ORIGIN_OPTIONS.find((opt) => opt.value === val);
                                return option?.label ?? val;
                              })
                              .join(", ") || "-"}
                          </p>
                        </div>
                      ) : null}
                      {candidateDetails.languages ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Languages</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {parseMultiSelect(candidateDetails.languages)
                              .map((val) => {
                                const option = LANGUAGE_OPTIONS.find((opt) => opt.value === val.toLowerCase());
                                return option?.label ?? val;
                              })
                              .join(", ") || "-"}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Salary Expectations */}
                  {(candidateDetails.baseSalaryExpectation || candidateDetails.totalSalaryExpectation) ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Salary Expectations</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {candidateDetails.baseSalaryExpectation ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Base Salary Expectation</p>
                            <p className="mt-1 text-sm text-slate-900">
                              ₪{candidateDetails.baseSalaryExpectation.toLocaleString()}
                            </p>
                          </div>
                        ) : null}
                        {candidateDetails.totalSalaryExpectation ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Total Salary Expectation</p>
                            <p className="mt-1 text-sm text-slate-900">
                              ₪{candidateDetails.totalSalaryExpectation.toLocaleString()}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* Education */}
                  {(candidateDetails.educationInstitution || candidateDetails.educationProgram) ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Education</h3>
                      <div className="space-y-3">
                        {candidateDetails.educationInstitution ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Institution</p>
                            <p className="mt-1 text-sm text-slate-900">{candidateDetails.educationInstitution}</p>
                          </div>
                        ) : null}
                        {candidateDetails.educationProgram ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Program</p>
                            <p className="mt-1 text-sm text-slate-900">{candidateDetails.educationProgram}</p>
                          </div>
                        ) : null}
                        {(candidateDetails.educationStartYear || candidateDetails.educationEndYear) ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Duration</p>
                            <p className="mt-1 text-sm text-slate-900">
                              {candidateDetails.educationStartYear ?? "?"} - {candidateDetails.educationEndYear ?? "Present"}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* Certification */}
                  {(candidateDetails.certificationIssuer || candidateDetails.certificationName) ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Certification</h3>
                      <div className="space-y-3">
                        {candidateDetails.certificationName ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Certification Name</p>
                            <p className="mt-1 text-sm text-slate-900">{candidateDetails.certificationName}</p>
                          </div>
                        ) : null}
                        {candidateDetails.certificationIssuer ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Issuer</p>
                            <p className="mt-1 text-sm text-slate-900">{candidateDetails.certificationIssuer}</p>
                          </div>
                        ) : null}
                        {(candidateDetails.certificationStartYear || candidateDetails.certificationEndYear) ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Duration</p>
                            <p className="mt-1 text-sm text-slate-900">
                              {candidateDetails.certificationStartYear ?? "?"} - {candidateDetails.certificationEndYear ?? "Present"}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* Employment History */}
                  {candidateDetails.employmentHistory && candidateDetails.employmentHistory.length > 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Employment History</h3>
                      <div className="space-y-4">
                        {candidateDetails.employmentHistory.map((history: any, index: number) => (
                          <div key={index} className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
                            <p className="font-semibold text-slate-900">{history.roleTitle}</p>
                            <p className="text-sm text-slate-600">{history.companyName}</p>
                            <p className="text-xs text-slate-500 mt-1">
                              {history.startMonth}/{history.startYear} -{" "}
                              {history.isCurrent
                                ? "Present"
                                : `${history.endMonth ?? ""}/${history.endYear ?? ""}`}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Assessment Scores */}
                  {candidateDetails.assessment ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Assessment Scores</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs font-medium text-slate-500">Confidence</p>
                          <p className="mt-1 text-sm text-slate-900">{candidateDetails.assessment.confidenceScore ?? "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-slate-500">Objection Handling</p>
                          <p className="mt-1 text-sm text-slate-900">{candidateDetails.assessment.objectionHandlingScore ?? "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-slate-500">Proactivity</p>
                          <p className="mt-1 text-sm text-slate-900">{candidateDetails.assessment.proactivityScore ?? "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-slate-500">Resilience</p>
                          <p className="mt-1 text-sm text-slate-900">{candidateDetails.assessment.resilienceScore ?? "-"}</p>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Files & Documents */}
                  {(candidateDetails.resumeUrl || candidateDetails.coverLetterUrl || candidateDetails.introVideoUrl || candidateDetails.salesCallRecordingUrl || candidateDetails.otherFileUrl) ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Files & Documents</h3>
                      <div className="space-y-2">
                        {candidateDetails.resumeUrl ? (
                          <div>
                            <a
                              href={candidateDetails.resumeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-[#2146f5] hover:underline"
                            >
                              Resume
                            </a>
                          </div>
                        ) : null}
                        {candidateDetails.coverLetterUrl ? (
                          <div>
                            <a
                              href={candidateDetails.coverLetterUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-[#2146f5] hover:underline"
                            >
                              Cover Letter
                            </a>
                          </div>
                        ) : null}
                        {candidateDetails.introVideoUrl ? (
                          <div>
                            <a
                              href={candidateDetails.introVideoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-[#2146f5] hover:underline"
                            >
                              Introduction Video
                            </a>
                          </div>
                        ) : null}
                        {candidateDetails.salesCallRecordingUrl ? (
                          <div>
                            <a
                              href={candidateDetails.salesCallRecordingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-[#2146f5] hover:underline"
                            >
                              Sales Call Recording
                            </a>
                          </div>
                        ) : null}
                        {candidateDetails.otherFileUrl ? (
                          <div>
                            <a
                              href={candidateDetails.otherFileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-[#2146f5] hover:underline"
                            >
                              Other File
                            </a>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* Application Note */}
                  {candidateDetails.applicationNote ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Application Note</h3>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{candidateDetails.applicationNote}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </EmployerDashboardShell>
  );
}
