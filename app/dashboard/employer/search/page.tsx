"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import LoadMoreButton from "../../components/LoadMoreButton";
import DashboardToolbarSlot from "../../components/DashboardToolbarSlot";
import { useSession } from "../../components/SessionProvider";
import { peekCachedJson, primeCachedJson } from "../../components/use-cached-json";
import { useDebouncedValue } from "../../components/use-debounced-value";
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
// URL `fetchCandidates(1)` builds when no filter is set.
const DEFAULT_FIRST_PAGE_URL = `/api/candidates/search?page=1&pageSize=${PAGE_SIZE}`;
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

type ApiSearchCandidate = {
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
};

/** What we keep in the client cache for a first results page. */
type CachedSearchPage = { candidates: ApiSearchCandidate[]; hasMore: boolean };

export default function EmployerSearchPage() {
  const tCand = useTranslations("employerCandidates");
  const tSearch = useTranslations("employerSearch");
  const tAds = useTranslations("employerAds");
  const session = useSession();
  const userId = session?.user.id ?? null;
  const mapCandidates = useCallback(
    (list: ApiSearchCandidate[]): SearchCandidateCard[] => {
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

      return list.map((candidate) => ({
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
    },
    [tCand, tAds],
  );

  // Revisit: seed the default (unfiltered) first page from the client
  // cache so the results render immediately; the mount fetch below then
  // refreshes them in the background.
  const [initialCachedPage] = useState(() =>
    peekCachedJson<CachedSearchPage>(userId, DEFAULT_FIRST_PAGE_URL),
  );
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
  const [candidates, setCandidates] = useState<SearchCandidateCard[]>(() =>
    initialCachedPage ? mapCandidates(initialCachedPage.candidates) : [],
  );
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(() => initialCachedPage?.hasMore ?? false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(() => !initialCachedPage);
  const [error, setError] = useState("");
  const [subscriptionRequired, setSubscriptionRequired] = useState(false);
  const [shortlistUpdatingId, setShortlistUpdatingId] = useState<string | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [profileModalCandidateId, setProfileModalCandidateId] = useState<string | null>(null);
  const [subscriptionDialogOpen, setSubscriptionDialogOpen] = useState(false);

  // Free-text inputs are debounced so typing doesn't fire a request per
  // keystroke.
  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const debouncedMinSalary = useDebouncedValue(minSalary.trim(), 300);
  const debouncedMaxSalary = useDebouncedValue(maxSalary.trim(), 300);
  // Only the newest request may touch state; older ones are aborted so an
  // out-of-order response can never overwrite newer results.
  const requestRef = useRef<AbortController | null>(null);
  // Cache key of the first page currently shown (for shortlist patches).
  const firstPageUrlRef = useRef<string | null>(null);

  const fetchCandidates = useCallback(async (pageNum: number, append: boolean) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;

    const params = new URLSearchParams();
    if (debouncedQuery) {
      params.set("q", debouncedQuery);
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
    if (debouncedMinSalary) {
      params.set("minSalary", debouncedMinSalary);
    }
    if (debouncedMaxSalary) {
      params.set("maxSalary", debouncedMaxSalary);
    }
    if (shortlistedOnly) {
      params.set("shortlisted", "1");
    }
    params.set("page", String(pageNum));
    params.set("pageSize", String(PAGE_SIZE));
    const url = `/api/candidates/search?${params.toString()}`;

    // A first page already loaded this session is shown immediately and
    // refreshed in the background instead of flashing a spinner.
    const cached = append ? undefined : peekCachedJson<CachedSearchPage>(userId, url);
    if (!append) firstPageUrlRef.current = url;
    if (append) {
      setLoadingMore(true);
    } else if (cached) {
      setCandidates(mapCandidates(cached.candidates));
      setHasMore(cached.hasMore);
      setPage(1);
      setSubscriptionRequired(false);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: controller.signal,
      });
      const payload = (await response.json()) as {
        error?: string;
        hasMore?: boolean;
        candidates?: ApiSearchCandidate[];
      };
      if (controller.signal.aborted) return;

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

      if (!append) {
        primeCachedJson(userId, url, {
          candidates: payload.candidates,
          hasMore: Boolean(payload.hasMore),
        } satisfies CachedSearchPage);
      }

      const mapped = mapCandidates(payload.candidates);

      setCandidates((prev) => (append ? [...prev, ...mapped] : mapped));
      setHasMore(Boolean(payload.hasMore));
      setPage(pageNum);
    } catch {
      // Superseded by a newer request — that one owns the UI state now.
      if (controller.signal.aborted) return;
      setError(tCand("searchErrorNetwork"));
      if (!append) setCandidates([]);
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
        setLoadingMore(false);
      }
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
    debouncedMinSalary,
    debouncedMaxSalary,
    debouncedQuery,
    shortlistedOnly,
    userId,
    mapCandidates,
    tCand,
  ]);

  // Abort whatever is still in flight when leaving the page.
  useEffect(() => () => requestRef.current?.abort(), []);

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
        // Keep the cached first page in sync so a revisit doesn't flash the
        // previous shortlist state before revalidating.
        const firstPageUrl = firstPageUrlRef.current;
        const cachedPage = firstPageUrl
          ? peekCachedJson<CachedSearchPage>(userId, firstPageUrl)
          : undefined;
        if (firstPageUrl && cachedPage) {
          primeCachedJson(userId, firstPageUrl, {
            ...cachedPage,
            candidates: cachedPage.candidates.map((item) =>
              item.id === id ? { ...item, shortlisted: Boolean(payload.shortlisted) } : item,
            ),
          } satisfies CachedSearchPage);
        }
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
          {/* Paywall / intro state. Deliberately plain and editorial: a
              white card, a short brand rule above the heading and a
              numbered two-column list separated by hairline dividers —
              no icon-in-tinted-square tiles. Numbers and text share one
              row box (`items-center`, no top margins) so they stay
              vertically centred whether a line wraps or not. */}
          <section
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            dir="rtl"
          >
            <div className="px-5 py-8 sm:px-10 sm:py-10">
              <div className="text-right">
                <span className="block h-1 w-10 rounded-full bg-[#2146f5]" aria-hidden />
                <h2 className="mt-5 text-2xl font-bold leading-tight text-slate-900 sm:text-[28px]">
                  {tSearch("paywallTitle")}
                </h2>
                <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
                  {tSearch("paywallSubtitle")}
                </p>
              </div>

              <ol className="mt-8 grid border-t border-slate-200 sm:grid-cols-2 sm:gap-x-10">
                {(
                  [
                    "paywallFeatureSearch",
                    "paywallFeatureContacts",
                    "paywallFeatureChannels",
                    "paywallFeatureProfile",
                    "paywallFeatureShortlist",
                    "paywallFeatureInvite",
                  ] as const
                ).map((key, index) => (
                  <li
                    key={key}
                    className="flex min-h-[72px] items-center gap-4 border-b border-slate-200 py-4"
                  >
                    <span
                      className="w-8 shrink-0 text-base font-semibold leading-none tabular-nums text-[#2146f5]"
                      aria-hidden
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-base leading-7 text-slate-700">{tSearch(key)}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-8 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => setSubscriptionDialogOpen(true)}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#2146f5] px-8 text-base font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
                >
                  {tSearch("paywallCta")}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : error ? (
        <div className="px-4 pt-6 sm:px-6">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-600">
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
