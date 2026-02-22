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

import { type EmployerAgentFilter, type EmployerAgentType, AGENT_LABELS } from "./ads-types";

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
  { value: "all", label: "Availability: all" },
  { value: "immediate", label: "Immediate start" },
  { value: "week", label: "Within 1 week" },
  { value: "month", label: "Within 1 month" },
] as const;

const experienceOptions = [
  { value: "all", label: "Experience: all" },
  { value: "entry", label: "0-1 years" },
  { value: "mid", label: "2-4 years" },
  { value: "senior", label: "5+ years" },
] as const;

const salaryOptions = [
  { value: "all", label: "Salary: all" },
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
          <p className="text-lg font-semibold text-slate-900">Candidate Search</p>
          <p className="text-xs text-slate-500">Matching profiles: {resultsCount}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              className="h-10 w-64 rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder="Search candidate profile..."
              dir="rtl"
            />
          </div>

          <div className="relative">
            <select
              value={availability}
              onChange={(event) => onAvailabilityChange(event.target.value as AvailabilityFilter)}
              className="h-10 min-w-[165px] appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              dir="rtl"
            >
              {availabilityOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="relative">
            <select
              value={experience}
              onChange={(event) => onExperienceChange(event.target.value as ExperienceFilter)}
              className="h-10 min-w-[150px] appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              dir="rtl"
            >
              {experienceOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="relative">
            <select
              value={salary}
              onChange={(event) => onSalaryChange(event.target.value as SalaryFilter)}
              className="h-10 min-w-[150px] appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              dir="rtl"
            >
              {salaryOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={shortlistedOnly}
              onChange={(event) => onShortlistedOnlyChange(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
            />
            Shortlisted only
          </label>
        </div>
      </div>

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-right"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Search policy</p>
            <p className="text-xs text-slate-600">
              Results are aligned with required criteria and your selected filters.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">
              Active filters: {activeFilters}
            </span>
            <span className="rounded-full bg-[#E6F8F5] px-3 py-1 font-semibold text-[#0f8f7d]">
              Matches: {resultsCount}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
