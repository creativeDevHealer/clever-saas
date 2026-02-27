"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerSearchResults, {
  type SearchCandidateCard,
} from "../components/EmployerSearchResults";
import EmployerSearchToolbar from "../components/EmployerSearchToolbar";
import { type EmployerAgentFilter, type EmployerAgentType } from "../components/ads-types";

type AvailabilityFilter = "all" | "immediate" | "week" | "month";
type ExperienceFilter = "all" | "entry" | "mid" | "senior";
type SalaryFilter = "all" | "8k" | "12k" | "16k";

function mapAgentType(value: string | null | undefined): EmployerAgentType {
  const normalized = value?.toLowerCase().trim() ?? "";

  if (normalized.includes("field")) return "field";
  if (normalized.includes("front") || normalized.includes("person")) return "front";
  if (normalized.includes("online") || normalized.includes("digital")) return "online";
  if (normalized.includes("commission")) return "commission";
  return "phone";
}

function mapAvailability(value: string | null | undefined): SearchCandidateCard["availability"] {
  const normalized = value?.toLowerCase().trim() ?? "";

  if (normalized.includes("immediate")) return "immediate";
  if (normalized.includes("week")) return "week";
  if (normalized.includes("month")) return "month";
  return "month";
}

function deriveFitPercent(assessment?: {
  confidenceScore?: number;
  objectionHandlingScore?: number;
  proactivityScore?: number;
  resilienceScore?: number;
} | null) {
  if (!assessment) {
    return 0;
  }

  const values = [
    assessment.confidenceScore ?? 0,
    assessment.objectionHandlingScore ?? 0,
    assessment.proactivityScore ?? 0,
    assessment.resilienceScore ?? 0,
  ];

  const validValues = values.filter((value) => value > 0);
  if (validValues.length === 0) {
    return 0;
  }

  return Math.round(validValues.reduce((sum, value) => sum + value, 0) / validValues.length);
}

export default function EmployerSearchPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [experience, setExperience] = useState<ExperienceFilter>("all");
  const [salary, setSalary] = useState<SalaryFilter>("all");
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [candidates, setCandidates] = useState<SearchCandidateCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [shortlistUpdatingId, setShortlistUpdatingId] = useState<string | null>(null);

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (agentFilter !== "all") {
        params.set("agentType", agentFilter);
      }
      if (availability !== "all") {
        params.set("availability", availability);
      }
      if (salary === "8k") {
        params.set("minSalary", "8000");
      }
      if (salary === "12k") {
        params.set("minSalary", "12000");
      }
      if (salary === "16k") {
        params.set("minSalary", "16000");
      }
      if (shortlistedOnly) {
        params.set("shortlisted", "1");
      }

      const response = await fetch(`/api/candidates/search?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        error?: string;
        candidates?: Array<{
          id: string;
          fullName: string;
          agentType?: string | null;
          availability?: string | null;
          baseSalaryExpectation?: number | null;
          totalSalaryExpectation?: number | null;
          about?: string | null;
          assessment?: {
            confidenceScore?: number;
            objectionHandlingScore?: number;
            proactivityScore?: number;
            resilienceScore?: number;
          } | null;
          shortlisted?: boolean;
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.candidates) {
        setError(payload.error ?? "Failed to load candidate search results.");
        setCandidates([]);
        return;
      }

      setCandidates(
        payload.candidates.map((candidate) => ({
          id: candidate.id,
          fullName: candidate.fullName,
          headline: candidate.agentType || "Sales candidate",
          bio: candidate.about || "No profile summary yet.",
          salaryExpectation:
            candidate.totalSalaryExpectation ?? candidate.baseSalaryExpectation ?? 0,
          yearsExperience: 0,
          availability: mapAvailability(candidate.availability),
          agentType: mapAgentType(candidate.agentType),
          fitPercent: deriveFitPercent(candidate.assessment),
          shortlisted: Boolean(candidate.shortlisted),
        })),
      );
    } catch {
      setError("Unexpected network error while searching candidates.");
      setCandidates([]);
    } finally {
      setLoading(false);
    }
  }, [agentFilter, availability, query, salary, shortlistedOnly]);

  useEffect(() => {
    void fetchCandidates();
  }, [fetchCandidates]);

  const filteredCandidates = useMemo(() => {
    return candidates.filter((candidate) => {
      if (experience === "entry" && candidate.yearsExperience > 1) {
        return false;
      }
      if (experience === "mid" && (candidate.yearsExperience < 2 || candidate.yearsExperience > 4)) {
        return false;
      }
      if (experience === "senior" && candidate.yearsExperience < 5) {
        return false;
      }
      return true;
    });
  }, [candidates, experience]);

  const toggleShortlist = (id: string) => {
    const candidate = candidates.find((item) => item.id === id);
    if (!candidate || shortlistUpdatingId) {
      return;
    }

    setShortlistUpdatingId(id);
    setError("");

    void (async () => {
      const nextState = !candidate.shortlisted;
      try {
        const response = await fetch("/api/employer/favorites", {
          method: nextState ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ candidateId: id }),
        });

        const payload = (await response.json()) as { error?: string; shortlisted?: boolean };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok) {
          setError(payload.error ?? "Failed to update shortlist.");
          return;
        }

        setCandidates((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, shortlisted: Boolean(payload.shortlisted) } : item,
          ),
        );
      } catch {
        setError("Unexpected network error while updating shortlist.");
      } finally {
        setShortlistUpdatingId(null);
      }
    })();
  };

  const messageCandidate = (id: string) => {
    if (submitting) {
      return;
    }

    const candidate = candidates.find((item) => item.id === id);
    if (!candidate) {
      return;
    }

    setSubmitting(true);
    setError("");

    void (async () => {
      try {
        const response = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidateId: candidate.id,
            initialMessage: `Hi ${candidate.fullName}, we'd like to discuss a role opportunity.`,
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
        setSubmitting(false);
      }
    })();
  };

  return (
    <EmployerDashboardShell
      toolbar={
        <EmployerSearchToolbar
          resultsCount={filteredCandidates.length}
          query={query}
          onQueryChange={setQuery}
          agentFilter={agentFilter}
          onAgentFilterChange={setAgentFilter}
          availability={availability}
          onAvailabilityChange={setAvailability}
          experience={experience}
          onExperienceChange={setExperience}
          salary={salary}
          onSalaryChange={setSalary}
          shortlistedOnly={shortlistedOnly}
          onShortlistedOnlyChange={setShortlistedOnly}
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
          Loading candidate search results...
        </div>
      ) : (
        <EmployerSearchResults
          candidates={filteredCandidates}
          onToggleShortlist={toggleShortlist}
          onMessage={messageCandidate}
        />
      )}
    </EmployerDashboardShell>
  );
}
