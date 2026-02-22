"use client";

import {
  BadgePercent,
  Car,
  ChevronDown,
  LayoutGrid,
  Monitor,
  Phone,
  Plus,
  Search,
  User,
} from "lucide-react";

import {
  type EmployerAdsSort,
  type EmployerAgentFilter,
  type EmployerAgentType,
  type EmployerSubscription,
  AGENT_LABELS,
} from "./ads-types";

type EmployerAdsToolbarProps = {
  subscription: EmployerSubscription;
  searchValue: string;
  onSearchChange: (value: string) => void;
  sortValue: EmployerAdsSort;
  onSortChange: (value: EmployerAdsSort) => void;
  agentFilter: EmployerAgentFilter;
  onAgentFilterChange: (value: EmployerAgentFilter) => void;
  showDrafts: boolean;
  onShowDraftsChange: (next: boolean) => void;
  stats: {
    total: number;
    live: number;
    pendingPayment: number;
  };
  onCreateDraft: () => void;
  onOpenPurchase: () => void;
};

const agentButtons: Array<{
  key: EmployerAgentType;
  Icon: typeof Phone;
}> = [
  { key: "phone", Icon: Phone },
  { key: "field", Icon: Car },
  { key: "front", Icon: User },
  { key: "online", Icon: Monitor },
  { key: "commission", Icon: BadgePercent },
];

const sortLabels: Record<EmployerAdsSort, string> = {
  none: "No sorting",
  newest: "Newest first",
  oldest: "Oldest first",
  expiry: "Closest expiry",
};

export default function EmployerAdsToolbar({
  subscription,
  searchValue,
  onSearchChange,
  sortValue,
  onSortChange,
  agentFilter,
  onAgentFilterChange,
  showDrafts,
  onShowDraftsChange,
  stats,
  onCreateDraft,
  onOpenPurchase,
}: EmployerAdsToolbarProps) {
  const allSelected = agentFilter === "all";

  return (
    <section className="space-y-4 px-6 py-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-end gap-2" dir="rtl">
        <button
          className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${
            allSelected
              ? "border-[#1c3ed6] bg-[#1c3ed6] text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          type="button"
          onClick={() => onAgentFilterChange("all")}
          aria-pressed={allSelected}
        >
          <span>All agents</span>
          <LayoutGrid className="h-3.5 w-3.5" />
        </button>
        {agentButtons.map(({ key, Icon }) => {
          const selected = agentFilter === key;
          return (
            <button
              key={key}
              className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${
                selected
                  ? "border-[#1c3ed6] bg-[#1c3ed6] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              type="button"
              onClick={() => onAgentFilterChange(key)}
              aria-pressed={selected}
            >
              <span>{AGENT_LABELS[key]}</span>
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4" dir="rtl">
        <div className="text-right">
          <p className="text-lg font-semibold text-slate-900">
            My job postings ({stats.total})
          </p>
          <p className="text-xs text-slate-500">
            Live: {stats.live} | Pending payment: {stats.pendingPayment}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={showDrafts}
              onChange={(event) => onShowDraftsChange(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#1c3ed6] focus:ring-[#1c3ed6]"
            />
            Show drafts
          </label>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-10 w-64 rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder="Search posting..."
              dir="rtl"
            />
          </div>

          <div className="relative">
            <select
              value={sortValue}
              onChange={(event) => onSortChange(event.target.value as EmployerAdsSort)}
              className="h-10 min-w-[164px] appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-9 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              dir="rtl"
            >
              {Object.entries(sortLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          <button
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[#2146f5] px-4 text-xs font-semibold text-[#2146f5]"
            type="button"
            onClick={onOpenPurchase}
          >
            Purchase postings
          </button>
          <button
            className="inline-flex h-10 items-center justify-center gap-1 rounded-xl bg-[#2146f5] px-4 text-xs font-semibold text-white"
            type="button"
            onClick={onCreateDraft}
          >
            <Plus className="h-4 w-4" />
            Create draft
          </button>
        </div>
      </div>

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-right"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Subscription: {subscription.planName}
            </p>
            <p className="text-xs text-slate-600">
              Publish is payment-gated. Drafts do not consume posting quota.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`rounded-full px-3 py-1 font-semibold ${
                subscription.active
                  ? "bg-[#E6F8F5] text-[#0f8f7d]"
                  : "bg-[#FCE9E7] text-[#b5534b]"
              }`}
            >
              {subscription.active ? "Active" : "Inactive"}
            </span>
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">
              Remaining postings: {subscription.tokens}
            </span>
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">
              Duration: {subscription.durationWeeks} weeks
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
