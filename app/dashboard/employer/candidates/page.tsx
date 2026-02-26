"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import EmployerCandidatesTable, {
  type EmployerCandidateRow,
  type EmployerCandidateStage,
} from "../components/EmployerCandidatesTable";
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
};

function mapAgentType(value: string | null | undefined): EmployerAgentType {
  const normalized = value?.toLowerCase().trim() ?? "";

  if (normalized.includes("field")) return "field";
  if (normalized.includes("front") || normalized.includes("person")) return "front";
  if (normalized.includes("online") || normalized.includes("digital")) return "online";
  if (normalized.includes("commission")) return "commission";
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
          jobId: candidate.jobId,
          updatedAtTs: new Date(candidate.updatedAt).getTime(),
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

  const messageCandidate = (id: string) => {
    if (updating) {
      return;
    }

    const row = rows.find((item) => item.id === id);
    if (!row) {
      return;
    }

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

      {loading ? (
        <div className="px-6 py-6 text-center text-sm text-slate-500">
          Loading candidate pipeline...
        </div>
      ) : (
        <EmployerCandidatesTable
          rows={filteredRows}
          onAdvanceStage={advanceStage}
          onMessage={messageCandidate}
        />
      )}
    </EmployerDashboardShell>
  );
}
