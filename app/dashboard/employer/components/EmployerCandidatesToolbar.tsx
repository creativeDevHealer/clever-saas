"use client";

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

import {
  type EmployerAgentFilter,
  type EmployerAgentType,
  AGENT_LABELS,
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

const stageOptions: Array<{ value: CandidateStageFilter; label: string }> = [
  { value: "all", label: "All stages" },
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "interview", label: "Interview" },
  { value: "hired", label: "Hired" },
];

const sortOptions: Array<{ value: CandidateSort; label: string }> = [
  { value: "match", label: "Best match" },
  { value: "recent", label: "Most recent" },
  { value: "name", label: "Name A-Z" },
];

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
  const allSelected = agentFilter === "all";
  const stageLabel =
    stageFilter === "all"
      ? "All stages"
      : stageOptions.find((option) => option.value === stageFilter)?.label ?? "All stages";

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
        <div className="mb-3 text-right">
          <p className="text-lg font-semibold text-slate-900">My candidates ({stats.total})</p>
          <p className="text-xs text-slate-500">New candidates: {stats.newCount}</p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3 md:col-span-3 xl:col-span-1">
            <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Search
              <Search className="h-3.5 w-3.5" />
            </p>
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder="Search candidate or posting..."
              dir="rtl"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label="Sort by"
              value={sortValue}
              options={sortOptions}
              onChange={(value) => onSortChange(value as CandidateSort)}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label="Status"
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
            <p className="text-sm font-semibold text-slate-900">Candidate pipeline state</p>
            <p className="text-xs text-slate-600">
              Move candidates through stages (new -&gt; contacted -&gt; interview -&gt; hired).
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">
              Current filter: {stageLabel}
            </span>
            <span className="rounded-full bg-[#E6F8F5] px-3 py-1 font-semibold text-[#0f8f7d]">
              Total in pipeline: {stats.total}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
