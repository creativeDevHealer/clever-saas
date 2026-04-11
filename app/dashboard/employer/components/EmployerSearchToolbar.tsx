"use client";

import { useMemo } from "react";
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

import { type EmployerAgentFilter, type EmployerAgentType, AGENT_MSG_KEY } from "./ads-types";
import FilterSelect from "./FilterSelect";
import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
} from "@/lib/matching-criteria";

type EmployerSearchToolbarProps = {
  resultsCount: number;
  query: string;
  onQueryChange: (value: string) => void;
  agentFilter: EmployerAgentFilter;
  onAgentFilterChange: (value: EmployerAgentFilter) => void;
  employmentType: string;
  onEmploymentTypeChange: (value: string) => void;
  geographicFocus: string;
  onGeographicFocusChange: (value: string) => void;
  languages: string;
  onLanguagesChange: (value: string) => void;
  employmentExtent: string;
  onEmploymentExtentChange: (value: string) => void;
  leadTypes: string;
  onLeadTypesChange: (value: string) => void;
  experienceBracket: string;
  onExperienceBracketChange: (value: string) => void;
  customerTypes: string;
  onCustomerTypesChange: (value: string) => void;
  minSalary: string;
  onMinSalaryChange: (value: string) => void;
  maxSalary: string;
  onMaxSalaryChange: (value: string) => void;
  shortlistedOnly: boolean;
  onShortlistedOnlyChange: (next: boolean) => void;
};

const agentButtons: Array<{ key: EmployerAgentType; Icon: typeof Phone }> = [
  { key: "phone", Icon: Phone },
  { key: "frontline", Icon: User },
  { key: "hybrid", Icon: Monitor },
  { key: "field", Icon: Car },
  { key: "retail_floor", Icon: ShoppingBag },
  { key: "manager", Icon: BriefcaseBusiness },
];

export default function EmployerSearchToolbar({
  resultsCount,
  query,
  onQueryChange,
  agentFilter,
  onAgentFilterChange,
  employmentType,
  onEmploymentTypeChange,
  geographicFocus,
  onGeographicFocusChange,
  languages,
  onLanguagesChange,
  employmentExtent,
  onEmploymentExtentChange,
  leadTypes,
  onLeadTypesChange,
  experienceBracket,
  onExperienceBracketChange,
  customerTypes,
  onCustomerTypesChange,
  minSalary,
  onMinSalaryChange,
  maxSalary,
  onMaxSalaryChange,
  shortlistedOnly,
  onShortlistedOnlyChange,
}: EmployerSearchToolbarProps) {
  const t = useTranslations("employerSearch");
  const tm = useTranslations("matchingCriteria");
  const tAds = useTranslations("employerAds");

  const employmentTypeOptions = useMemo(
    () => [{ value: "all", label: t("optionAll") }, ...EMPLOYMENT_TYPE_OPTIONS],
    [t],
  );
  const geographicFocusOptions = useMemo(
    () => [{ value: "all", label: t("optionAll") }, ...JOB_REGION_OPTIONS],
    [t],
  );
  const languageOptions = useMemo(
    () => [{ value: "all", label: t("optionAll") }, ...LANGUAGE_OPTIONS],
    [t],
  );
  const employmentExtentOptions = useMemo(
    () => [{ value: "all", label: t("optionAll") }, ...EMPLOYMENT_SCOPE_OPTIONS],
    [t],
  );
  const leadTypeOptions = useMemo(
    () => [
      { value: "all", label: t("optionAll") },
      ...LEAD_ORIGIN_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`leadOrigin.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const experienceOptions = useMemo(
    () => [{ value: "all", label: t("optionAll") }, ...REQUIRED_EXPERIENCE_OPTIONS],
    [t],
  );
  const customerTypeOptions = useMemo(
    () => [
      { value: "all", label: t("optionAll") },
      ...CUSTOMER_TYPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`customerType.${o.value}` as never),
      })),
    ],
    [t, tm],
  );

  const allSelected = agentFilter === "all";
  const activeFilters =
    (agentFilter !== "all" ? 1 : 0) +
    (employmentType !== "all" ? 1 : 0) +
    (geographicFocus !== "all" ? 1 : 0) +
    (languages !== "all" ? 1 : 0) +
    (employmentExtent !== "all" ? 1 : 0) +
    (leadTypes !== "all" ? 1 : 0) +
    (experienceBracket !== "all" ? 1 : 0) +
    (customerTypes !== "all" ? 1 : 0) +
    (minSalary.trim().length > 0 ? 1 : 0) +
    (maxSalary.trim().length > 0 ? 1 : 0) +
    (shortlistedOnly ? 1 : 0) +
    (query.trim().length > 0 ? 1 : 0);

  return (
    <section className="space-y-4 px-6 py-4 text-slate-900">
      <div className="flex flex-wrap items-center gap-2">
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
              <span className="text-sm">{tAds(AGENT_MSG_KEY[key])}</span>
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
        <button
          className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${allSelected
            ? "border-slate-700 bg-slate-700 text-white"
            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          type="button"
          onClick={() => onAgentFilterChange("all")}
          aria-pressed={allSelected}
        >
          <span className="text-sm">{t("allAgents")}</span>
          <LayoutGrid className="h-4 w-4" />
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[#f3f4f6] p-3" dir="rtl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-right">
            <p className="text-lg font-semibold text-slate-900">{t("title")}</p>
            <p className="text-xs text-slate-500">{t("matchingProfiles", { count: resultsCount })}</p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={shortlistedOnly}
              onChange={(event) => onShortlistedOnlyChange(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
            />
            {t("shortlistedOnly")}
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3 xl:col-span-1">
            <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              {t("searchLabel")}
              <Search className="h-3.5 w-3.5" />
            </p>
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder={t("searchPlaceholder")}
              dir="rtl"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("filterEmploymentType")}
              value={employmentType}
              options={employmentTypeOptions}
              onChange={onEmploymentTypeChange}
              placeholder={t("filterSelectPlaceholder")}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("filterEmploymentExtent")}
              value={employmentExtent}
              options={employmentExtentOptions}
              onChange={onEmploymentExtentChange}
              placeholder={t("filterSelectPlaceholder")}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("filterGeographicFocus")}
              value={geographicFocus}
              options={geographicFocusOptions}
              onChange={onGeographicFocusChange}
              placeholder={t("filterSelectPlaceholder")}
            />
          </div>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("filterLanguages")}
              value={languages}
              options={languageOptions}
              onChange={onLanguagesChange}
              placeholder={t("filterSelectPlaceholder")}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("filterLeadTypes")}
              value={leadTypes}
              options={leadTypeOptions}
              onChange={onLeadTypesChange}
              placeholder={t("filterSelectPlaceholder")}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("filterExperience")}
              value={experienceBracket}
              options={experienceOptions}
              onChange={onExperienceBracketChange}
              placeholder={t("filterSelectPlaceholder")}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <FilterSelect
              label={t("filterCustomerTypes")}
              value={customerTypes}
              options={customerTypeOptions}
              onChange={onCustomerTypesChange}
              placeholder={t("filterSelectPlaceholder")}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              {t("minSalary")}
            </p>
            <input
              value={minSalary}
              onChange={(event) => onMinSalaryChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder={t("salaryPlaceholderExample")}
              inputMode="numeric"
              dir="rtl"
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#eef1f5] p-3">
            <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              {t("maxSalary")}
            </p>
            <input
              value={maxSalary}
              onChange={(event) => onMaxSalaryChange(event.target.value)}
              className="h-11 w-full rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              placeholder={t("salaryPlaceholderExampleMax")}
              inputMode="numeric"
              dir="rtl"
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
            <p className="text-sm font-semibold text-slate-900">{t("searchPolicy")}</p>
            <p className="text-xs text-slate-600">{t("searchPolicyBody")}</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">
              {t("activeFilters", { count: activeFilters })}
            </span>
            <span className="rounded-full bg-[#E6F8F5] px-3 py-1 font-semibold text-[#0f8f7d]">
              {t("matches", { count: resultsCount })}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
