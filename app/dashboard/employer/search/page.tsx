"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Message, ProfileCircle, Send2, Sms, Star, TickCircle } from "@/lib/iconsax";
import { Database, Loader2 } from "lucide-react";
import { toast } from "sonner";

import LoadMoreButton from "../../components/LoadMoreButton";
import DashboardToolbarSlot from "../../components/DashboardToolbarSlot";
import EmployerSearchResults, {
  type SearchCandidateCard,
} from "../components/EmployerSearchResults";
import EmployerSearchToolbar from "../components/EmployerSearchToolbar";
import ReportCandidateDialog from "../components/ReportCandidateDialog";
import BuySubscriptionDialog from "../components/BuySubscriptionDialog";
import { parseMultiSelect } from "@/lib/matching-criteria";

const EmployerCandidateProfileModal = dynamic(
  () =>
    import("../components/EmployerCandidateProfileModal").then(
      (m) => m.EmployerCandidateProfileModal,
    ),
  { ssr: false },
);

const PAGE_SIZE = 20;
import { AGENT_MSG_KEY, type EmployerAgentFilter, type EmployerAgentType } from "../components/ads-types";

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
  const tAds = useTranslations("employerAds");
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
  const [error, setError] = useState("");
  const [subscriptionRequired, setSubscriptionRequired] = useState(false);
  const [shortlistUpdatingId, setShortlistUpdatingId] = useState<string | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [profileModalCandidateId, setProfileModalCandidateId] = useState<string | null>(null);
  const [subscriptionDialogOpen, setSubscriptionDialogOpen] = useState(false);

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
          profilePictureUrl?: string | null;
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (response.status === 402) {
        setSubscriptionRequired(true);
        if (!append) setCandidates([]);
        return;
      }

      if (!response.ok || !payload.candidates) {
        setError(payload.error ?? tCand("searchErrorLoad"));
        if (!append) setCandidates([]);
        return;
      }

      setSubscriptionRequired(false);

      const buildHeadline = (raw: string | null | undefined): string => {
        if (!raw) return tCand("searchHeadlineFallback");
        const types = Array.from(
          new Set(
            raw
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
              .map(mapAgentType),
          ),
        );
        if (types.length === 0) return tCand("searchHeadlineFallback");
        return types.map((type) => tAds(AGENT_MSG_KEY[type])).join(", ");
      };

      const mapped = payload.candidates.map((candidate) => ({
        id: candidate.id,
        fullName: candidate.fullName,
        headline: buildHeadline(candidate.agentType),
        bio: candidate.about || tCand("searchBioFallback"),
        salaryExpectation:
          candidate.totalSalaryExpectation ?? candidate.baseSalaryExpectation ?? 0,
        experienceBracket: candidate.experienceBracket ?? "no_experience",
        customerTypes: parseMultiSelect(candidate.customerTypes ?? "none_unknown"),
        availability: candidate.availability ?? null,
        agentType: mapAgentType(candidate.agentType),
        fitPercent: deriveFitPercent(candidate.assessment),
        shortlisted: Boolean(candidate.shortlisted),
        profilePictureUrl: candidate.profilePictureUrl ?? null,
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
    tAds,
  ]);

  useEffect(() => {
    void fetchCandidates(1, false);
  }, [fetchCandidates]);

  // Refetch when the subscription dialog signals a successful
  // purchase via `clever-billing-updated` — the previous 402 will
  // now flip to a 200 and the results render.
  useEffect(() => {
    const handler = () => {
      void fetchCandidates(1, false);
    };
    window.addEventListener("clever-billing-updated", handler);
    return () => window.removeEventListener("clever-billing-updated", handler);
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

    const nextState = !candidate.shortlisted;
    setShortlistUpdatingId(id);
    setError("");

    void (async () => {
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

        // Only flip local state once the server confirms — the button
        // and badge stay on the previous value while the request is in
        // flight, with a spinner on the button as the only signal.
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


  const reportCandidate = (id: string) => {
    setReportTargetId(id);
  };

  const submitReport = (reason: string, details: string | null) => {
    if (!reportTargetId || reportSubmitting) return;
    const targetId = reportTargetId;
    setReportSubmitting(true);
    setError("");

    void (async () => {
      try {
        const response = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetType: "CANDIDATE",
            targetId,
            reason,
            details,
          }),
        });

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        const payload = (await response.json().catch(() => null)) as { error?: string } | null;

        if (!response.ok) {
          toast.error(payload?.error ?? tSearch("reportErrorSubmit"));
          return;
        }

        toast.success(tSearch("reportThankYouAlert"));
        setReportTargetId(null);
      } catch {
        toast.error(tSearch("reportErrorNetwork"));
      } finally {
        setReportSubmitting(false);
      }
    })();
  };

  return (
    <>
      <DashboardToolbarSlot>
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
      </DashboardToolbarSlot>
      {subscriptionRequired ? (
        <div className="px-4 pt-6 sm:px-6">
          <section
            className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-[#EEF2FF] via-white to-[#F0F8F5] shadow-sm"
            dir="rtl"
          >
            <div className="px-6 py-7 sm:px-10 sm:py-10">
              <div className="flex flex-col items-center text-center sm:items-start sm:text-right">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2146f5]/10 text-[#2146f5]">
                  <Database className="h-6 w-6" aria-hidden />
                </span>
                <h2 className="mt-4 text-2xl font-semibold text-slate-900">
                  {tSearch("paywallTitle")}
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
                  {tSearch("paywallSubtitle")}
                </p>
              </div>

              <ul className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2">
                {[
                  { Icon: TickCircle, key: "paywallFeatureSearch" as const },
                  { Icon: ProfileCircle, key: "paywallFeatureContacts" as const },
                  { Icon: Sms, key: "paywallFeatureChannels" as const },
                  { Icon: Message, key: "paywallFeatureProfile" as const },
                  { Icon: Star, key: "paywallFeatureShortlist" as const },
                  { Icon: Send2, key: "paywallFeatureInvite" as const },
                ].map(({ Icon, key }) => (
                  <li
                    key={key}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700"
                  >
                    <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2146f5]/10 text-[#2146f5]">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="leading-snug">{tSearch(key)}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 flex flex-col items-stretch gap-2 sm:mt-8 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => setSubscriptionDialogOpen(true)}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-6 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
                >
                  {tSearch("paywallCta")}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : error ? (
        <div className="px-4 pt-6 sm:px-6">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        </div>
      ) : null}

      {subscriptionRequired ? null : loading ? (
        <div
          className="flex items-center justify-center px-4 py-12 sm:px-6"
          role="status"
          aria-label={tSearch("loadingResults")}
        >
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
          <span className="sr-only">{tSearch("loadingResults")}</span>
        </div>
      ) : (
        <EmployerSearchResults
          candidates={filteredCandidates}
          onToggleShortlist={toggleShortlist}
          onReport={reportCandidate}
          onViewProfile={(id) => setProfileModalCandidateId(id)}
          shortlistUpdatingId={shortlistUpdatingId}
        />
      )}

      {!loading && !subscriptionRequired ? (
        <LoadMoreButton
          onClick={handleLoadMore}
          loading={loadingMore}
          hasMore={hasMore}
        />
      ) : null}

      <ReportCandidateDialog
        open={reportTargetId !== null}
        submitting={reportSubmitting}
        onCancel={() => {
          if (!reportSubmitting) setReportTargetId(null);
        }}
        onSubmit={submitReport}
      />

      {profileModalCandidateId ? (
        <EmployerCandidateProfileModal
          open={Boolean(profileModalCandidateId)}
          onClose={() => setProfileModalCandidateId(null)}
          candidateId={profileModalCandidateId}
          overlayZClass="z-[60]"
        />
      ) : null}

      <BuySubscriptionDialog
        open={subscriptionDialogOpen}
        onClose={() => setSubscriptionDialogOpen(false)}
      />
    </>
  );
}
