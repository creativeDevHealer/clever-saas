"use client";

import { useTranslations } from "next-intl";
import { Add, Briefcase, Call, Car, Element4, Monitor, SearchNormal, Setting4, ShoppingBag, User } from "@/lib/iconsax";
import { useMemo, useState } from "react";

import {
  type EmployerAdsSort,
  type EmployerAgentFilter,
  type EmployerAgentType,
  type EmployerSubscription,
} from "./ads-types";
import FilterSelect from "./FilterSelect";

const AGENT_MSG_KEY: Record<EmployerAgentType, `agents.${EmployerAgentType}`> = {
  phone: "agents.phone",
  frontline: "agents.frontline",
  hybrid: "agents.hybrid",
  field: "agents.field",
  retail_floor: "agents.retail_floor",
  manager: "agents.manager",
};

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
  Icon: typeof Call;
}> = [
    { key: "phone", Icon: Call },
    { key: "frontline", Icon: User },
    { key: "hybrid", Icon: Monitor },
    { key: "field", Icon: Car },
    { key: "retail_floor", Icon: ShoppingBag },
    { key: "manager", Icon: Briefcase },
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
  const t = useTranslations("employerAds");
  const tCommon = useTranslations("common");
  const allSelected = agentFilter === "all";
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const sortOptions = useMemo(
    () =>
      [
        { value: "newest" as const, label: t("sortNewest") },
        { value: "popular" as const, label: t("sortPopular") },
        { value: "az" as const, label: t("sortAz") },
      ] satisfies Array<{ value: EmployerAdsSort; label: string }>,
    [t],
  );

  const statusOptions = useMemo(
    () => [
      { value: "all", label: t("statusAll") },
      { value: "published", label: t("statusPublished") },
    ],
    [t],
  );

  return (
    <section className="space-y-4 px-4 py-4 text-slate-900 sm:px-6">
      {/* Mobile: horizontal scroll strip so the long Hebrew labels
          don't pile into 3 awkward rows. Desktop: natural wrap. */}
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
        {/* Role chips — same styling as the candidate search toolbar:
            fixed height + leading-none so label and icon share one
            optical centre line; icons are muted on idle chips. */}
        <button
          className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] font-medium leading-none transition ${allSelected
            ? "border-slate-700 bg-slate-700 text-white"
            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          type="button"
          onClick={() => onAgentFilterChange("all")}
          aria-pressed={allSelected}
        >
          <span className="whitespace-nowrap">{t("allAgents")}</span>
          <Element4
            className={`h-[18px] w-[18px] shrink-0 ${allSelected ? "text-white" : "text-slate-400"}`}
            aria-hidden
          />
        </button>
        {agentButtons.map(({ key, Icon }) => {
          const selected = agentFilter === key;
          return (
            <button
              key={key}
              className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] font-medium leading-none transition ${selected
                ? "border-slate-700 bg-slate-700 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              type="button"
              onClick={() => onAgentFilterChange(key)}
              aria-pressed={selected}
            >
              <span className="whitespace-nowrap">{t(AGENT_MSG_KEY[key])}</span>
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${selected ? "text-white" : "text-slate-400"}`}
                aria-hidden
              />
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[#f3f4f6] p-3" dir="rtl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="min-w-0 flex-1 text-right">
            <p className="text-base font-semibold text-slate-900 sm:text-xl">
              {t("myJobPostings", { count: stats.total })}
            </p>
            <p className="text-xs text-slate-500 sm:text-sm">
              {t("livePendingLine", { live: stats.live, pending: stats.pendingPayment })}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              // Extended via min-width (not extra padding) and a notch
              // larger text so the primary CTA is more eye-catching
              // without inflating its internal spacing.
              className="inline-flex h-12 min-w-[13rem] items-center justify-center gap-2 rounded-[12px] bg-[#2146f5] px-5 text-base font-semibold text-white cursor-pointer sm:h-11 sm:min-w-[12rem] sm:gap-2 sm:rounded-[10px] sm:px-4"
              type="button"
              onClick={onCreateDraft}
            >
              <Add className="h-5 w-5" />
              {t("createPosting")}
            </button>
          </div>
        </div>

        {/* Mobile: search + filters toggle on one row; sort/status
            collapsed behind the button. Desktop: 4-col grid like before. */}
        <div className="flex items-center gap-2 sm:hidden">
          <div className="relative flex-1">
            <SearchNormal className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-white px-3 pe-9 text-base text-slate-700 placeholder:text-slate-400 sm:text-sm focus:outline-none"
              placeholder={t("searchPlaceholder")}
              dir="rtl"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-pressed={mobileFiltersOpen}
            className={`inline-flex h-11 shrink-0 items-center gap-1 rounded-[10px] border px-3 text-sm font-semibold transition sm:text-xs ${mobileFiltersOpen
              ? "border-[#2146f5] bg-[#2146f5]/5 text-[#2146f5]"
              : "border-slate-300 bg-white text-slate-700"
              }`}
          >
            <Setting4 className="h-4 w-4" aria-hidden />
            {tCommon("filters")}
          </button>
        </div>
        {mobileFiltersOpen ? (
          <div className="grid grid-cols-2 gap-2 sm:hidden">
            <div className="rounded-xl bg-[#eef1f5] p-2">
              <FilterSelect
                label={t("sortBy")}
                value={sortValue}
                options={sortOptions}
                onChange={(value) => onSortChange(value as EmployerAdsSort)}
              />
            </div>
            <div className="rounded-xl bg-[#eef1f5] p-2">
              <FilterSelect
                label={t("status")}
                value={showDrafts ? "all" : "published"}
                options={statusOptions}
                onChange={(value) => onShowDraftsChange(value === "all")}
              />
            </div>
          </div>
        ) : null}

        {/* Desktop layout — search input + sort + status as labelled cards. */}
        <div className="hidden grid-cols-1 gap-3 sm:grid md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3 xl:col-span-2">
            <p className="mb-1.5 flex items-center justify-start gap-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              {t("searchLabel")}
              <SearchNormal className="h-3.5 w-3.5" />
            </p>
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-base text-slate-700 placeholder:text-slate-400 sm:text-sm focus:outline-none"
              placeholder={t("searchPlaceholder")}
              dir="rtl"
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("sortBy")}
              value={sortValue}
              options={sortOptions}
              onChange={(value) => onSortChange(value as EmployerAdsSort)}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("status")}
              value={showDrafts ? "all" : "published"}
              options={statusOptions}
              onChange={(value) => onShowDraftsChange(value === "all")}
            />
          </div>
        </div>
      </div>

    </section>
  );
}
