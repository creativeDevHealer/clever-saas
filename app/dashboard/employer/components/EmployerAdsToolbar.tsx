"use client";

import {
  BriefcaseBusiness,
  Car,
  LayoutGrid,
  Monitor,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  User,
} from "lucide-react";

import {
  type EmployerAdsSort,
  type EmployerAgentFilter,
  type EmployerAgentType,
  type EmployerSubscription,
  AGENT_LABELS,
} from "./ads-types";
import FilterSelect from "./FilterSelect";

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
  // onOpenPurchase?: () => void; // Commented out - purchase feature skipped (made optional)
};

const agentButtons: Array<{
  key: EmployerAgentType;
  Icon: typeof Phone;
}> = [
    { key: "phone", Icon: Phone },
    { key: "frontline", Icon: User },
    { key: "hybrid", Icon: Monitor },
    { key: "field", Icon: Car },
    { key: "retail_floor", Icon: ShoppingBag },
    { key: "manager", Icon: BriefcaseBusiness },
  ];

const sortOptions: Array<{ value: EmployerAdsSort; label: string }> = [
  { value: "none", label: "None" },
  { value: "az", label: "A–Z" },
  { value: "newest", label: "Date (newest first)" },
  { value: "oldest", label: "Date (oldest first)" },
  { value: "expiry", label: "Closest expiry" },
];

const statusOptions = [
  { value: "all", label: "All ads" },
  { value: "published", label: "Published only" },
];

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
  // onOpenPurchase, // Commented out - purchase feature skipped
}: EmployerAdsToolbarProps) {
  const allSelected = agentFilter === "all";

  return (
    <section className="space-y-4 px-6 py-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-end gap-2" dir="rtl">
        <button
          className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${allSelected
            ? "border-slate-700 bg-slate-700 text-white"
            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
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
              className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${selected
                ? "border-slate-700 bg-slate-700 text-white"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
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

      <div className="rounded-2xl border border-slate-200 bg-[#f3f4f6] p-3" dir="rtl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="text-right">
            <p className="text-lg font-semibold text-slate-900">My job postings ({stats.total})</p>
            <p className="text-xs text-slate-500">Live: {stats.live} | Pending payment: {stats.pendingPayment}</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Purchase button commented out - purchase feature skipped
            <button
              className="inline-flex h-10 items-center justify-center rounded-[10px] border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
              type="button"
              onClick={onOpenPurchase}
            >
              Purchase postings
            </button>
            */}
            <button
              className="inline-flex h-10 items-center justify-center gap-1 rounded-[10px] bg-[#2146f5] px-4 text-xs font-semibold text-white cursor-pointer"
              type="button"
              onClick={onCreateDraft}
            >
              <Plus className="h-4 w-4" />
              Create posting
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3 xl:col-span-2">
            <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Search
              <Search className="h-3.5 w-3.5" />
            </p>
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder="Search posting..."
              dir="rtl"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label="Sort by"
              value={sortValue}
              options={sortOptions}
              onChange={(value) => onSortChange(value as EmployerAdsSort)}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label="Status"
              value={showDrafts ? "all" : "published"}
              options={statusOptions}
              onChange={(value) => onShowDraftsChange(value === "all")}
            />
          </div>
        </div>
      </div>

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-right"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Subscription: {subscription.planName}</p>
            <p className="text-xs text-slate-600">Publish is payment-gated. Drafts do not consume posting quota.</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`rounded-full px-3 py-1 font-semibold ${subscription.active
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
