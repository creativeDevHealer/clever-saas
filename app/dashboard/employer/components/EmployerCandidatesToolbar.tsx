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
  User,
} from "lucide-react";
import { useMemo } from "react";

import {
  type EmployerAgentFilter,
  type EmployerAgentType,
} from "./ads-types";
import FilterSelect from "./FilterSelect";

type CandidateSort = "match" | "recent" | "name";
type CandidateStageFilter = "all" | "new" | "contacted" | "interview" | "hired";

type EmployerCandidatesToolbarProps = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  sortValue: CandidateSort;
  onSortChange: (value: CandidateSort) => void;
  stageFilter: CandidateStageFilter;
  onStageFilterChange: (value: CandidateStageFilter) => void;
  agentFilter: EmployerAgentFilter;
  onAgentFilterChange: (value: EmployerAgentFilter) => void;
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
  stats,
}: EmployerCandidatesToolbarProps) {
  const t = useTranslations("employerCandidates");
  const tAds = useTranslations("employerAds");
  const allSelected = agentFilter === "all";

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
    <section className="space-y-4 px-6 py-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-end gap-2" dir="rtl">
        <button
          className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${
            allSelected
              ? "border-slate-700 bg-slate-700 text-white"
              : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          type="button"
          onClick={() => onAgentFilterChange("all")}
          aria-pressed={allSelected}
        >
          <span>{tAds("allAgents")}</span>
          <LayoutGrid className="h-3.5 w-3.5" />
        </button>
        {agentButtons.map(({ key, Icon }) => {
          const selected = agentFilter === key;
          return (
            <button
              key={key}
              className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${
                selected
                  ? "border-slate-700 bg-slate-700 text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              type="button"
              onClick={() => onAgentFilterChange(key)}
              aria-pressed={selected}
            >
              <span>{tAds(AGENT_MSG_KEY[key])}</span>
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[#f3f4f6] p-3" dir="rtl">
        <div className="mb-3 text-right">
          <p className="text-lg font-semibold text-slate-900">
            {t("myCandidates", { count: stats.total })}
          </p>
          <p className="text-xs text-slate-500">{t("newCandidates", { count: stats.newCount })}</p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3 md:col-span-3 xl:col-span-1">
            <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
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

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-right"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">{t("pipelineTitle")}</p>
            <p className="text-xs text-slate-600">{t("pipelineHint")}</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">
              {t("currentFilter", { stage: stageLabel })}
            </span>
            <span className="rounded-full bg-[#E6F8F5] px-3 py-1 font-semibold text-[#0f8f7d]">
              {t("totalInPipeline", { total: stats.total })}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
