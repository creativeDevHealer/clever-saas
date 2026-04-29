"use client";

import { useTranslations } from "next-intl";
import {
  BriefcaseBusiness,
  Car,
  LayoutGrid,
  Monitor,
  Phone,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  User,
} from "lucide-react";
import { useMemo, useState } from "react";

import {
  type EmployerAgentFilter,
  type EmployerAgentType,
} from "./ads-types";
import FilterSelect from "./FilterSelect";

type CandidateSort = "match" | "recent" | "name";
type CandidateStageFilter = "all" | "new" | "contacted" | "interview" | "hired";
type CandidateSource = "applied" | "invited";

type EmployerCandidatesToolbarProps = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  sortValue: CandidateSort;
  onSortChange: (value: CandidateSort) => void;
  stageFilter: CandidateStageFilter;
  onStageFilterChange: (value: CandidateStageFilter) => void;
  agentFilter: EmployerAgentFilter;
  onAgentFilterChange: (value: EmployerAgentFilter) => void;
  source: CandidateSource;
  onSourceChange: (value: CandidateSource) => void;
  stats: {
    total: number;
    newCount: number;
  };
};

const agentButtons: Array<{ key: EmployerAgentType; Icon: typeof Phone }> = [
  { key: "phone", Icon: Phone },
  { key: "frontline", Icon: User },
  { key: "hybrid", Icon: Monitor },
  { key: "field", Icon: Car },
  { key: "retail_floor", Icon: ShoppingBag },
  { key: "manager", Icon: BriefcaseBusiness },
];

const AGENT_MSG_KEY: Record<EmployerAgentType, `agents.${EmployerAgentType}`> = {
  phone: "agents.phone",
  frontline: "agents.frontline",
  hybrid: "agents.hybrid",
  field: "agents.field",
  retail_floor: "agents.retail_floor",
  manager: "agents.manager",
};

export default function EmployerCandidatesToolbar({
  searchValue,
  onSearchChange,
  sortValue,
  onSortChange,
  stageFilter,
  onStageFilterChange,
  agentFilter,
  onAgentFilterChange,
  source,
  onSourceChange,
  stats,
}: EmployerCandidatesToolbarProps) {
  const t = useTranslations("employerCandidates");
  const tAds = useTranslations("employerAds");
  const tCommon = useTranslations("common");
  const allSelected = agentFilter === "all";
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const sortOptions = useMemo(
    () =>
      [
        { value: "match" as const, label: t("sortMatch") },
        { value: "recent" as const, label: t("sortRecent") },
        { value: "name" as const, label: t("sortName") },
      ] satisfies Array<{ value: CandidateSort; label: string }>,
    [t],
  );

  const stageOptions = useMemo(
    () =>
      [
        { value: "all" as const, label: t("stageAll") },
        { value: "new" as const, label: t("stageNew") },
        { value: "contacted" as const, label: t("stageContacted") },
        { value: "interview" as const, label: t("stageInterview") },
        { value: "hired" as const, label: t("stageHired") },
      ] satisfies Array<{ value: CandidateStageFilter; label: string }>,
    [t],
  );

  const stageLabel =
    stageFilter === "all"
      ? t("stageAll")
      : stageOptions.find((option) => option.value === stageFilter)?.label ?? t("stageAll");

  return (
    <section className="space-y-4 px-4 py-4 text-slate-900 sm:px-6">
      {/* Mobile: horizontal scroll strip; desktop: natural wrap. */}
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
        <button
          className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${allSelected
            ? "border-slate-700 bg-slate-700 text-white"
            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          type="button"
          onClick={() => onAgentFilterChange("all")}
          aria-pressed={allSelected}
        >
          <span className="whitespace-nowrap text-sm">{tAds("allAgents")}</span>
          <LayoutGrid className="h-4 w-4" />
        </button>
        {agentButtons.map(({ key, Icon }) => {
          const selected = agentFilter === key;
          return (
            <button
              key={key}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${selected
                ? "border-slate-700 bg-slate-700 text-white"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              type="button"
              onClick={() => onAgentFilterChange(key)}
              aria-pressed={selected}
            >
              <span className="whitespace-nowrap text-sm">{tAds(AGENT_MSG_KEY[key])}</span>
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[#f3f4f6] p-3" dir="rtl">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3 text-right">
          <div>
            <p className="text-base font-semibold text-slate-900 sm:text-lg">
              {t("myCandidates", { count: stats.total })}
            </p>
            <p className="text-xs text-slate-500">{t("newCandidates", { count: stats.newCount })}</p>
          </div>
          <div
            className="inline-flex rounded-full border border-slate-200 bg-white p-1"
            role="group"
            aria-label={t("sourceApplied")}
          >
            <button
              type="button"
              onClick={() => onSourceChange("applied")}
              aria-pressed={source === "applied"}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                source === "applied"
                  ? "bg-[#2146f5] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("sourceApplied")}
            </button>
            <button
              type="button"
              onClick={() => onSourceChange("invited")}
              aria-pressed={source === "invited"}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                source === "invited"
                  ? "bg-[#2146f5] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("sourceInvited")}
            </button>
          </div>
        </div>

        {/* Mobile: search + filters toggle on one row; sort/status
            collapsed behind the button. Desktop: 3-col grid. */}
        <div className="flex items-center gap-2 sm:hidden">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-white px-3 pe-9 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder={t("searchPlaceholder")}
              dir="rtl"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-pressed={mobileFiltersOpen}
            className={`inline-flex h-11 shrink-0 items-center gap-1 rounded-[10px] border px-3 text-xs font-semibold transition ${mobileFiltersOpen
              ? "border-[#2146f5] bg-[#2146f5]/5 text-[#2146f5]"
              : "border-slate-300 bg-white text-slate-700"
              }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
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
                onChange={(value) => onSortChange(value as CandidateSort)}
              />
            </div>
            <div className="rounded-xl bg-[#eef1f5] p-2">
              <FilterSelect
                label={t("status")}
                value={stageFilter}
                options={stageOptions}
                onChange={(value) => onStageFilterChange(value as CandidateStageFilter)}
              />
            </div>
          </div>
        ) : null}

        {/* Desktop layout — search + sort + status as labelled cards. */}
        <div className="hidden grid-cols-1 gap-3 sm:grid md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3 md:col-span-3 xl:col-span-1">
            <p className="mb-1.5 flex items-center justify-start gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              {t("searchLabel")}
              <Search className="h-3.5 w-3.5" />
            </p>
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder={t("searchPlaceholder")}
              dir="rtl"
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("sortBy")}
              value={sortValue}
              options={sortOptions}
              onChange={(value) => onSortChange(value as CandidateSort)}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("status")}
              value={stageFilter}
              options={stageOptions}
              onChange={(value) => onStageFilterChange(value as CandidateStageFilter)}
            />
          </div>
        </div>
      </div>

    </section>
  );
}
