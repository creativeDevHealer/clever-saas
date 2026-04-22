"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import LoadMoreButton from "../../components/LoadMoreButton";
import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerSearchResults, {
  type SearchCandidateCard,
} from "../components/EmployerSearchResults";
import EmployerMessageComposerModal from "../components/EmployerMessageComposerModal";
import EmployerSearchToolbar from "../components/EmployerSearchToolbar";
import { parseMultiSelect } from "@/lib/matching-criteria";

const PAGE_SIZE = 20;
import { type EmployerAgentFilter, type EmployerAgentType } from "../components/ads-types";

function mapAgentType(value: string | null | undefined): EmployerAgentType {
  const normalized = value?.toLowerCase().trim() ?? "";

  if (normalized.includes("frontline")) return "frontline";
  if (normalized.includes("retail")) return "retail_floor";
  if (normalized.includes("hybrid")) return "hybrid";
  if (normalized.includes("field")) return "field";
  if (normalized.includes("manager")) return "manager";
  return "phone";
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
  const tCand = useTranslations("employerCandidates");
  const tSearch = useTranslations("employerSearch");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [employmentType, setEmploymentType] = useState("all");
  const [geographicFocus, setGeographicFocus] = useState("all");
  const [languages, setLanguages] = useState("all");
  const [employmentExtent, setEmploymentExtent] = useState("all");
  const [leadTypes, setLeadTypes] = useState("all");
  const [experienceBracket, setExperienceBracket] = useState("all");
  const [customerTypes, setCustomerTypes] = useState("all");
  const [minSalary, setMinSalary] = useState("");
  const [maxSalary, setMaxSalary] = useState("");
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [candidates, setCandidates] = useState<SearchCandidateCard[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [shortlistUpdatingId, setShortlistUpdatingId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerCandidateId, setComposerCandidateId] = useState<string | null>(null);

  const fetchCandidates = useCallback(async (pageNum: number, append: boolean) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const params = new URLSearchParams();
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (agentFilter !== "all") {
        params.set("agentType", agentFilter);
      }
      if (employmentType !== "all") {
        params.set("employmentType", employmentType);
      }
      if (geographicFocus !== "all") {
        params.set("geographicFocus", geographicFocus);
      }
      if (languages !== "all") {
        params.set("languages", languages);
      }
      if (employmentExtent !== "all") {
        params.set("employmentExtent", employmentExtent);
      }
      if (leadTypes !== "all") {
        params.set("leadTypes", leadTypes);
      }
      if (experienceBracket !== "all") {
        params.set("experienceBracket", experienceBracket);
      }
      if (customerTypes !== "all") {
        params.set("customerTypes", customerTypes);
      }
      if (minSalary.trim()) {
        params.set("minSalary", minSalary.trim());
      }
      if (maxSalary.trim()) {
        params.set("maxSalary", maxSalary.trim());
      }
      if (shortlistedOnly) {
        params.set("shortlisted", "1");
      }
      params.set("page", String(pageNum));
      params.set("pageSize", String(PAGE_SIZE));

      const response = await fetch(`/api/candidates/search?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        error?: string;
        hasMore?: boolean;
        candidates?: Array<{
          id: string;
          fullName: string;
          agentType?: string | null;
          availability?: string | null;
          baseSalaryExpectation?: number | null;
          totalSalaryExpectation?: number | null;
          experienceBracket?: string | null;
          customerTypes?: string | null;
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
        setError(payload.error ?? tCand("searchErrorLoad"));
        if (!append) setCandidates([]);
        return;
      }

      const mapped = payload.candidates.map((candidate) => ({
        id: candidate.id,
        fullName: candidate.fullName,
        headline: candidate.agentType || tCand("searchHeadlineFallback"),
        bio: candidate.about || tCand("searchBioFallback"),
        salaryExpectation:
          candidate.totalSalaryExpectation ?? candidate.baseSalaryExpectation ?? 0,
        experienceBracket: candidate.experienceBracket ?? "no_experience",
        customerTypes: parseMultiSelect(candidate.customerTypes ?? "none_unknown"),
        availability: candidate.availability ?? null,
        agentType: mapAgentType(candidate.agentType),
        fitPercent: deriveFitPercent(candidate.assessment),
        shortlisted: Boolean(candidate.shortlisted),
        hasConversation: Boolean((candidate as any).hasConversation),
      }));

      setCandidates((prev) => (append ? [...prev, ...mapped] : mapped));
      setHasMore(Boolean(payload.hasMore));
      setPage(pageNum);
    } catch {
      setError(tCand("searchErrorNetwork"));
      if (!append) setCandidates([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [
    agentFilter,
    employmentType,
    geographicFocus,
    languages,
    employmentExtent,
    leadTypes,
    experienceBracket,
    customerTypes,
    minSalary,
    maxSalary,
    query,
    shortlistedOnly,
    tCand,
  ]);

  useEffect(() => {
    void fetchCandidates(1, false);
  }, [fetchCandidates]);

  const handleLoadMore = useCallback(() => {
    void fetchCandidates(page + 1, true);
  }, [fetchCandidates, page]);

  const filteredCandidates = useMemo(() => candidates, [candidates]);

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
          setError(payload.error ?? tCand("shortlistErrorUpdate"));
          return;
        }

        setCandidates((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, shortlisted: Boolean(payload.shortlisted) } : item,
          ),
        );
      } catch {
        setError(tCand("shortlistErrorNetwork"));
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

    setComposerCandidateId(candidate.id);
    setComposerOpen(true);
  };

  const reportCandidate = (id: string) => {
    const candidate = candidates.find((item) => item.id === id);
    if (!candidate) {
      return;
    }

    const reason = window.prompt(tSearch("reportPromptWhy"));
    if (!reason) {
      return;
    }

    const details = window.prompt(tSearch("reportPromptDetailsOptional")) || null;

    setSubmitting(true);
    setError("");

    void (async () => {
      try {
        const response = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetType: "CANDIDATE",
            targetId: candidate.id,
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
          setError(payload.error ?? tSearch("reportErrorSubmit"));
          return;
        }

        window.alert(tSearch("reportThankYouAlert"));
      } catch {
        setError(tSearch("reportErrorNetwork"));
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
          employmentType={employmentType}
          onEmploymentTypeChange={setEmploymentType}
          geographicFocus={geographicFocus}
          onGeographicFocusChange={setGeographicFocus}
          languages={languages}
          onLanguagesChange={setLanguages}
          employmentExtent={employmentExtent}
          onEmploymentExtentChange={setEmploymentExtent}
          leadTypes={leadTypes}
          onLeadTypesChange={setLeadTypes}
          experienceBracket={experienceBracket}
          onExperienceBracketChange={setExperienceBracket}
          customerTypes={customerTypes}
          onCustomerTypesChange={setCustomerTypes}
          minSalary={minSalary}
          onMinSalaryChange={setMinSalary}
          maxSalary={maxSalary}
          onMaxSalaryChange={setMaxSalary}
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
          {tSearch("loadingResults")}
        </div>
      ) : (
        <EmployerSearchResults
          candidates={filteredCandidates}
          onToggleShortlist={toggleShortlist}
          onMessage={messageCandidate}
          onReport={reportCandidate}
        />
      )}

      <LoadMoreButton
        onClick={handleLoadMore}
        loading={loadingMore}
        hasMore={hasMore}
      />


      <EmployerMessageComposerModal
        open={composerOpen}
        onClose={() => {
          setComposerOpen(false);
          setComposerCandidateId(null);
        }}
        candidateName={candidates.find((c) => c.id === composerCandidateId)?.fullName ?? tCand("candidateFallbackName")}
        onSend={async (message) => {
          const candidate = candidates.find((c) => c.id === composerCandidateId);
          if (!candidate || submitting) return;

          setSubmitting(true);
          setError("");
          try {
            const response = await fetch("/api/conversations", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                candidateId: candidate.id,
                jobId: null,
                initialMessage: message,
              }),
            });

            const payload = (await response.json()) as { error?: string; conversation?: { id: string } };

            if (response.status === 401) {
              window.location.href = "/";
              return;
            }

            if (!response.ok || !payload.conversation?.id) {
              setError(payload.error ?? tCand("errorSendMessage"));
              return;
            }

            router.push(`/dashboard/employer/messages?conversation=${payload.conversation.id}`);
          } catch {
            setError(tCand("errorNetworkSendMessage"));
          } finally {
            setSubmitting(false);
          }
        }}
      />
    </EmployerDashboardShell>
  );
}
