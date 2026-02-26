"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import EmployerAdsTable from "./components/EmployerAdsTable";
import EmployerAdsToolbar from "./components/EmployerAdsToolbar";
import EmployerDashboardShell from "./components/EmployerDashboardShell";
import {
  type EmployerAdsSort,
  type EmployerAgentFilter,
  type EmployerAgentType,
  type EmployerPosting,
  type EmployerSubscription,
} from "./components/ads-types";

const fallbackSubscription: EmployerSubscription = {
  active: false,
  planName: "Basic",
  tokens: 0,
  durationWeeks: 2,
  expiresAt: null,
};

function mapAgentType(value: string | null | undefined): EmployerAgentType {
  const normalized = value?.toLowerCase().trim() ?? "";

  if (normalized.includes("field")) return "field";
  if (normalized.includes("front") || normalized.includes("person")) return "front";
  if (normalized.includes("online") || normalized.includes("digital")) return "online";
  if (normalized.includes("commission")) return "commission";
  return "phone";
}

function mapStatus(value: string): EmployerPosting["status"] {
  if (value === "LIVE") return "live";
  if (value === "EXPIRED") return "expired";
  if (value === "PENDING_PAYMENT") return "pending_payment";
  return "draft";
}

export default function EmployerDashboard() {
  const [postings, setPostings] = useState<EmployerPosting[]>([]);
  const [subscription, setSubscription] = useState<EmployerSubscription>(fallbackSubscription);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState<EmployerAdsSort>("none");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [showDrafts, setShowDrafts] = useState(true);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [packagePostings, setPackagePostings] = useState(3);
  const [packageDuration, setPackageDuration] = useState<2 | 4>(2);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");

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
        jobs?: Array<{
          id: string;
          title: string;
          region?: string | null;
          agentType?: string | null;
          mandatoryCriteriaCount: number;
          status: "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "EXPIRED";
          applications?: Array<unknown>;
          createdAt: string;
          publishedAt?: string | null;
          expiresAt?: string | null;
        }>;
      };

      const employerPayload = (await employerResponse.json()) as {
        error?: string;
        employer?: {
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
        setError(jobsPayload.error ?? "Failed to load job postings.");
        return;
      }

      if (!employerResponse.ok) {
        setError(employerPayload.error ?? "Failed to load subscription data.");
        return;
      }

      setPostings(
        jobsPayload.jobs.map((job) => ({
          id: job.id,
          title: job.title,
          region: job.region ?? "-",
          agentType: mapAgentType(job.agentType),
          mandatoryCount: job.mandatoryCriteriaCount,
          applicants: job.applications?.length ?? 0,
          createdAt: job.createdAt,
          publishedAt: job.publishedAt ?? null,
          expiresAt: job.expiresAt ?? null,
          status: mapStatus(job.status),
        })),
      );

      const subscriptionData = employerPayload.subscription;
      const employerData = employerPayload.employer;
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
      setError("Unexpected network error while loading dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("checkout_session");
    const paymentState = params.get("payment");

    if (paymentState === "cancelled") {
      setError("Payment was cancelled.");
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
          setError(payload.error ?? "Failed to verify payment.");
          return;
        }

        if (payload.status === "paid") {
          setPurchaseOpen(false);
          setNotice("Payment confirmed. Your subscription was updated.");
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
          setError("Payment failed. Please try again.");
          return;
        }

        if (attempt < 20) {
          window.setTimeout(() => {
            void pollStatus(attempt + 1);
          }, 2000);
        } else {
          setError("Payment is still processing. Please refresh in a few seconds.");
        }
      } catch {
        setError("Failed to verify payment status.");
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

    if (sortValue === "none") {
      return filtered;
    }

    return [...filtered].sort((left, right) => {
      const leftDate = sortValue === "expiry" ? left.expiresAt : left.createdAt;
      const rightDate = sortValue === "expiry" ? right.expiresAt : right.createdAt;

      const leftTs = leftDate ? new Date(leftDate).getTime() : Number.MAX_SAFE_INTEGER;
      const rightTs = rightDate ? new Date(rightDate).getTime() : Number.MAX_SAFE_INTEGER;

      if (sortValue === "oldest" || sortValue === "expiry") {
        return leftTs - rightTs;
      }
      return rightTs - leftTs;
    });
  }, [postings, searchValue, showDrafts, agentFilter, sortValue]);

  const runAction = useCallback(
    async (action: () => Promise<void>) => {
      if (submitting) {
        return;
      }

      setSubmitting(true);
      setError("");

      try {
        await action();
      } finally {
        setSubmitting(false);
      }
    },
    [submitting],
  );

  const addDraft = () => {
    void runAction(async () => {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "New sales posting draft",
          region: "Not specified",
          mandatoryCriteriaCount: 0,
          agentType: "phone",
          description: null,
          city: null,
          availability: null,
          leadTypes: null,
          baseSalary: null,
          totalSalary: null,
          positionScope: null,
          employmentType: null,
          interactionType: null,
          optionalFieldsJson: null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to create draft posting.");
        return;
      }

      await fetchData();
    });
  };

  const deletePosting = (id: string) => {
    void runAction(async () => {
      const response = await fetch(`/api/jobs/${id}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to delete posting.");
        return;
      }

      await fetchData();
    });
  };

  const markCriteriaComplete = (id: string) => {
    void runAction(async () => {
      const response = await fetch(`/api/jobs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mandatoryCriteriaCount: 10 }),
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to update mandatory criteria.");
        return;
      }

      await fetchData();
    });
  };

  const publishPosting = (id: string) => {
    void runAction(async () => {
      const response = await fetch(`/api/jobs/${id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationWeeks: subscription.durationWeeks }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (response.status === 402) {
        setPurchaseOpen(true);
        setError(payload.error ?? "Subscription package required before publish.");
        await fetchData();
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to publish posting.");
        return;
      }

      await fetchData();
    });
  };

  const renewPosting = (id: string) => {
    publishPosting(id);
  };

  const markExpired = (id: string) => {
    void runAction(async () => {
      const response = await fetch(`/api/jobs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "EXPIRED" }),
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to mark posting as expired.");
        return;
      }

      await fetchData();
    });
  };

  const purchasePostings = () => {
    void runAction(async () => {
      const nextPlanType = packagePostings >= 5 ? "PREMIUM" : "BASIC";
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planType: nextPlanType,
          postingPackageSize: packagePostings,
          durationWeeks: packageDuration,
          context: "dashboard",
        }),
      });

      const payload = (await response.json()) as { error?: string; checkoutUrl?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.checkoutUrl) {
        setError(payload.error ?? "Failed to initialize payment.");
        return;
      }

      window.location.href = payload.checkoutUrl;
    });
  };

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
            onCreateDraft={addDraft}
            onOpenPurchase={() => setPurchaseOpen(true)}
          />
        }
      >
        {notice ? (
          <div className="px-6 pt-6">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              {notice}
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="px-6 pt-6">
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="px-6 py-6 text-center text-sm text-slate-500">
            Loading employer dashboard data...
          </div>
        ) : (
          <EmployerAdsTable
            postings={visiblePostings}
            onDelete={deletePosting}
            onPublish={publishPosting}
            onRenew={renewPosting}
            onCompleteCriteria={markCriteriaComplete}
            onExpireNow={markExpired}
            onOpenPurchase={() => setPurchaseOpen(true)}
          />
        )}
      </EmployerDashboardShell>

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
    </>
  );
}
