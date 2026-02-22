"use client";

import { useMemo, useState } from "react";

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

const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(value: Date, days: number): Date {
  return new Date(value.getTime() + days * DAY_MS);
}

function toIsoDate(value: Date): string {
  return value.toISOString();
}

const now = new Date();

const initialPostings: EmployerPosting[] = [
  {
    id: "post-1",
    title: "Inbound Phone Sales Specialist",
    region: "Tel Aviv",
    agentType: "phone",
    mandatoryCount: 10,
    applicants: 45,
    createdAt: toIsoDate(addDays(now, -9)),
    publishedAt: toIsoDate(addDays(now, -8)),
    expiresAt: toIsoDate(addDays(now, 5)),
    status: "live",
  },
  {
    id: "post-2",
    title: "Field Sales Representative",
    region: "Jerusalem",
    agentType: "field",
    mandatoryCount: 10,
    applicants: 31,
    createdAt: toIsoDate(addDays(now, -17)),
    publishedAt: toIsoDate(addDays(now, -15)),
    expiresAt: toIsoDate(addDays(now, -1)),
    status: "expired",
  },
  {
    id: "post-3",
    title: "Online Sales Agent (B2C)",
    region: "Remote",
    agentType: "online",
    mandatoryCount: 8,
    applicants: 0,
    createdAt: toIsoDate(addDays(now, -3)),
    publishedAt: null,
    expiresAt: null,
    status: "draft",
  },
  {
    id: "post-4",
    title: "Commission-Only Deal Closer",
    region: "Center District",
    agentType: "commission",
    mandatoryCount: 10,
    applicants: 0,
    createdAt: toIsoDate(addDays(now, -2)),
    publishedAt: null,
    expiresAt: null,
    status: "pending_payment",
  },
  {
    id: "post-5",
    title: "Frontal Sales Team Lead",
    region: "Haifa",
    agentType: "front",
    mandatoryCount: 10,
    applicants: 19,
    createdAt: toIsoDate(addDays(now, -7)),
    publishedAt: toIsoDate(addDays(now, -6)),
    expiresAt: toIsoDate(addDays(now, 7)),
    status: "live",
  },
];

export default function EmployerDashboard() {
  const [postings, setPostings] = useState<EmployerPosting[]>(initialPostings);
  const [subscription, setSubscription] = useState<EmployerSubscription>({
    active: true,
    planName: "Starter",
    tokens: 1,
    durationWeeks: 2,
    expiresAt: toIsoDate(addDays(now, 14)),
  });

  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState<EmployerAdsSort>("none");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [showDrafts, setShowDrafts] = useState(true);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [packagePostings, setPackagePostings] = useState(3);
  const [packageDuration, setPackageDuration] = useState<2 | 4>(2);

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
      const leftDate =
        sortValue === "expiry"
          ? left.expiresAt
          : left.createdAt;
      const rightDate =
        sortValue === "expiry"
          ? right.expiresAt
          : right.createdAt;

      const leftTs = leftDate ? new Date(leftDate).getTime() : Number.MAX_SAFE_INTEGER;
      const rightTs = rightDate ? new Date(rightDate).getTime() : Number.MAX_SAFE_INTEGER;

      if (sortValue === "oldest" || sortValue === "expiry") {
        return leftTs - rightTs;
      }
      return rightTs - leftTs;
    });
  }, [postings, searchValue, showDrafts, agentFilter, sortValue]);

  const addDraft = () => {
    setPostings((prev) => [
      {
        id: `post-${Date.now()}`,
        title: "New sales posting draft",
        region: "Not specified",
        agentType: "phone",
        mandatoryCount: 0,
        applicants: 0,
        createdAt: toIsoDate(new Date()),
        publishedAt: null,
        expiresAt: null,
        status: "draft",
      },
      ...prev,
    ]);
  };

  const deletePosting = (id: string) => {
    setPostings((prev) => prev.filter((posting) => posting.id !== id));
  };

  const markCriteriaComplete = (id: string) => {
    setPostings((prev) =>
      prev.map((posting) =>
        posting.id === id ? { ...posting, mandatoryCount: 10 } : posting,
      ),
    );
  };

  const publishPosting = (id: string) => {
    let shouldConsumeToken = false;
    let shouldOpenPurchase = false;

    setPostings((prev) =>
      prev.map((posting) => {
        if (posting.id !== id) {
          return posting;
        }

        if (posting.mandatoryCount < 10) {
          return posting;
        }

        if (!subscription.active || subscription.tokens <= 0) {
          shouldOpenPurchase = true;
          return { ...posting, status: "pending_payment" };
        }

        const publishedAt = new Date();
        const expiresAt = addDays(publishedAt, subscription.durationWeeks * 7);
        shouldConsumeToken = true;

        return {
          ...posting,
          status: "live",
          publishedAt: toIsoDate(publishedAt),
          expiresAt: toIsoDate(expiresAt),
        };
      }),
    );

    if (shouldConsumeToken) {
      setSubscription((prev) => ({ ...prev, tokens: Math.max(0, prev.tokens - 1) }));
    }
    if (shouldOpenPurchase) {
      setPurchaseOpen(true);
    }
  };

  const renewPosting = (id: string) => {
    if (!subscription.active || subscription.tokens <= 0) {
      setPurchaseOpen(true);
      return;
    }

    const renewedAt = new Date();
    const newExpiry = addDays(renewedAt, subscription.durationWeeks * 7);
    setPostings((prev) =>
      prev.map((posting) =>
        posting.id === id
          ? {
              ...posting,
              status: "live",
              publishedAt: toIsoDate(renewedAt),
              expiresAt: toIsoDate(newExpiry),
            }
          : posting,
      ),
    );
    setSubscription((prev) => ({ ...prev, tokens: Math.max(0, prev.tokens - 1) }));
  };

  const markExpired = (id: string) => {
    setPostings((prev) =>
      prev.map((posting) =>
        posting.id === id ? { ...posting, status: "expired" } : posting,
      ),
    );
  };

  const purchasePostings = () => {
    const planName = packagePostings >= 10 ? "Scale" : packagePostings >= 5 ? "Growth" : "Starter";
    setSubscription((prev) => ({
      active: true,
      planName,
      tokens: prev.tokens + packagePostings,
      durationWeeks: packageDuration,
      expiresAt: toIsoDate(addDays(new Date(), packageDuration * 7)),
    }));
    setPurchaseOpen(false);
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
        <EmployerAdsTable
          postings={visiblePostings}
          onDelete={deletePosting}
          onPublish={publishPosting}
          onRenew={renewPosting}
          onCompleteCriteria={markCriteriaComplete}
          onExpireNow={markExpired}
          onOpenPurchase={() => setPurchaseOpen(true)}
        />
      </EmployerDashboardShell>

      {purchaseOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
            <h2 className="text-lg font-semibold">Purchase posting package</h2>
            <p className="mt-1 text-sm text-slate-600">
              Jobs go live only after payment. Draft postings remain free.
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
                className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white"
              >
                Confirm purchase
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
