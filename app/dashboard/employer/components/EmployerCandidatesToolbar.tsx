"use client";

import {
  BadgePercent,
  Car,
  ChevronDown,
  LayoutGrid,
  Monitor,
  Phone,
  Search,
  User,
} from "lucide-react";

import {
  type EmployerAgentFilter,
  type EmployerAgentType,
  AGENT_LABELS,
} from "./ads-types";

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
  { key: "field", Icon: Car },
  { key: "front", Icon: User },
  { key: "online", Icon: Monitor },
  { key: "commission", Icon: BadgePercent },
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
            My Candidates ({stats.total})
          </p>
          <p className="text-xs text-slate-500">New candidates: {stats.newCount}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-10 w-64 rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder="Search candidate or posting..."
              dir="rtl"
            />
          </div>

          <div className="relative">
            <select
              value={sortValue}
              onChange={(event) => onSortChange(event.target.value as CandidateSort)}
              className="h-10 min-w-[150px] appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              dir="rtl"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="relative">
            <select
              value={stageFilter}
              onChange={(event) => onStageFilterChange(event.target.value as CandidateStageFilter)}
              className="h-10 min-w-[150px] appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              dir="rtl"
            >
              {stageOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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
              Move candidates through stages (new → contacted → interview → hired).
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
