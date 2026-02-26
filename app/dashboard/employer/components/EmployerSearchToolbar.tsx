"use client";

import {
  BadgePercent,
  Car,
  LayoutGrid,
  Monitor,
  Phone,
  Search,
  User,
} from "lucide-react";

import { type EmployerAgentFilter, type EmployerAgentType, AGENT_LABELS } from "./ads-types";
import FilterSelect from "./FilterSelect";

type AvailabilityFilter = "all" | "immediate" | "week" | "month";
type ExperienceFilter = "all" | "entry" | "mid" | "senior";
type SalaryFilter = "all" | "8k" | "12k" | "16k";

type EmployerSearchToolbarProps = {
  resultsCount: number;
  query: string;
  onQueryChange: (value: string) => void;
  agentFilter: EmployerAgentFilter;
  onAgentFilterChange: (value: EmployerAgentFilter) => void;
  availability: AvailabilityFilter;
  onAvailabilityChange: (value: AvailabilityFilter) => void;
  experience: ExperienceFilter;
  onExperienceChange: (value: ExperienceFilter) => void;
  salary: SalaryFilter;
  onSalaryChange: (value: SalaryFilter) => void;
  shortlistedOnly: boolean;
  onShortlistedOnlyChange: (next: boolean) => void;
};

const agentButtons: Array<{ key: EmployerAgentType; Icon: typeof Phone }> = [
  { key: "phone", Icon: Phone },
  { key: "field", Icon: Car },
  { key: "front", Icon: User },
  { key: "online", Icon: Monitor },
  { key: "commission", Icon: BadgePercent },
];

const availabilityOptions = [
  { value: "all", label: "All" },
  { value: "immediate", label: "Immediate" },
  { value: "week", label: "Within 1 week" },
  { value: "month", label: "Within 1 month" },
] as const;

const experienceOptions = [
  { value: "all", label: "All" },
  { value: "entry", label: "0-1 years" },
  { value: "mid", label: "2-4 years" },
  { value: "senior", label: "5+ years" },
] as const;

const salaryOptions = [
  { value: "all", label: "All" },
  { value: "8k", label: "From 8,000" },
  { value: "12k", label: "From 12,000" },
  { value: "16k", label: "From 16,000" },
] as const;

export default function EmployerSearchToolbar({
  resultsCount,
  query,
  onQueryChange,
  agentFilter,
  onAgentFilterChange,
  availability,
  onAvailabilityChange,
  experience,
  onExperienceChange,
  salary,
  onSalaryChange,
  shortlistedOnly,
  onShortlistedOnlyChange,
}: EmployerSearchToolbarProps) {
  const allSelected = agentFilter === "all";
  const activeFilters =
    (agentFilter !== "all" ? 1 : 0) +
    (availability !== "all" ? 1 : 0) +
    (experience !== "all" ? 1 : 0) +
    (salary !== "all" ? 1 : 0) +
    (shortlistedOnly ? 1 : 0) +
    (query.trim().length > 0 ? 1 : 0);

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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-right">
            <p className="text-lg font-semibold text-slate-900">Candidate search</p>
            <p className="text-xs text-slate-500">Matching profiles: {resultsCount}</p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={shortlistedOnly}
              onChange={(event) => onShortlistedOnlyChange(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
            />
            Shortlisted only
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3 xl:col-span-1">
            <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Search
              <Search className="h-3.5 w-3.5" />
            </p>
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder="Search candidate..."
              dir="rtl"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label="Availability"
              value={availability}
              options={availabilityOptions}
              onChange={(value) => onAvailabilityChange(value as AvailabilityFilter)}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label="Experience"
              value={experience}
              options={experienceOptions}
              onChange={(value) => onExperienceChange(value as ExperienceFilter)}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label="Salary"
              value={salary}
              options={salaryOptions}
              onChange={(value) => onSalaryChange(value as SalaryFilter)}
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
            <p className="text-sm font-semibold text-slate-900">Search policy</p>
            <p className="text-xs text-slate-600">Results are aligned with required criteria and your selected filters.</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">Active filters: {activeFilters}</span>
            <span className="rounded-full bg-[#E6F8F5] px-3 py-1 font-semibold text-[#0f8f7d]">Matches: {resultsCount}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
