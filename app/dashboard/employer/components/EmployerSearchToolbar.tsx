"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Briefcase, Call, Car, Element4, Monitor, SearchNormal, Setting4, ShoppingBag, User } from "@/lib/iconsax";
import { X } from "lucide-react";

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

const agentButtons: Array<{ key: EmployerAgentType; Icon: typeof Call }> = [
  { key: "phone", Icon: Call },
  { key: "frontline", Icon: User },
  { key: "hybrid", Icon: Monitor },
  { key: "field", Icon: Car },
  { key: "retail_floor", Icon: ShoppingBag },
  { key: "manager", Icon: Briefcase },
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
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const activeAdvancedCount =
    (employmentType !== "all" ? 1 : 0) +
    (geographicFocus !== "all" ? 1 : 0) +
    (languages !== "all" ? 1 : 0) +
    (employmentExtent !== "all" ? 1 : 0) +
    (leadTypes !== "all" ? 1 : 0) +
    (experienceBracket !== "all" ? 1 : 0) +
    (customerTypes !== "all" ? 1 : 0) +
    (minSalary.trim().length > 0 ? 1 : 0) +
    (maxSalary.trim().length > 0 ? 1 : 0);

  const clearAdvanced = () => {
    onEmploymentTypeChange("all");
    onGeographicFocusChange("all");
    onLanguagesChange("all");
    onEmploymentExtentChange("all");
    onLeadTypesChange("all");
    onExperienceBracketChange("all");
    onCustomerTypesChange("all");
    onMinSalaryChange("");
    onMaxSalaryChange("");
  };

  // FilterSelect doesn't honor the `i18nKey` field on option records, so we
  // pre-resolve labels here. Without this every dropdown above defaulted to
  // the English `label` field on each option and the values appeared in
  // English even in the Hebrew UI.
  const employmentTypeOptions = useMemo(
    () => [
      { value: "all", label: t("optionAll") },
      ...EMPLOYMENT_TYPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`employmentType.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const geographicFocusOptions = useMemo(
    () => [
      { value: "all", label: t("optionAll") },
      ...JOB_REGION_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`jobRegion.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const languageOptions = useMemo(
    () => [
      { value: "all", label: t("optionAll") },
      ...LANGUAGE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`language.${o.value}` as never),
      })),
    ],
    [t, tm],
  );
  const employmentExtentOptions = useMemo(
    () => [
      { value: "all", label: t("optionAll") },
      ...EMPLOYMENT_SCOPE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`employmentScope.${o.value}` as never),
      })),
    ],
    [t, tm],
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
    () => [
      { value: "all", label: t("optionAll") },
      ...REQUIRED_EXPERIENCE_OPTIONS.map((o) => ({
        value: o.value,
        label: tm(`requiredExperience.${o.value}` as never),
      })),
    ],
    [t, tm],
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
    <section className="space-y-4 px-4 py-4 text-slate-900 sm:px-6">
      {/* Mobile: horizontal scroll strip; desktop: natural wrap. */}
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
        {/* Role chips: fixed height + leading-none so label and icon share
            one optical centre line; icons are muted on idle chips so the
            text carries the chip rather than the pictogram. */}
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
              <span className="whitespace-nowrap">{tAds(AGENT_MSG_KEY[key])}</span>
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${selected ? "text-white" : "text-slate-400"}`}
                aria-hidden
              />
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[#f3f4f6] p-3" dir="rtl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-right">
            <p className="text-lg font-semibold leading-7 text-slate-900 sm:text-xl">{t("title")}</p>
            <p className="mt-0.5 text-sm leading-6 text-slate-500">{t("matchingProfiles", { count: resultsCount })}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <SearchNormal
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 end-3"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white ps-3 pe-9 text-base text-slate-700 placeholder:text-slate-400 sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder={t("searchPlaceholder")}
              dir="rtl"
            />
          </div>
          <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 sm:text-xs">
            <input
              type="checkbox"
              checked={shortlistedOnly}
              onChange={(event) => onShortlistedOnlyChange(event.target.checked)}
              className="h-3.5 w-3.5 shrink-0"
            />
            {t("shortlistedOnly")}
          </label>
          <button
            type="button"
            onClick={() => setAdvancedOpen((open) => !open)}
            aria-expanded={advancedOpen}
            aria-controls="employer-candidate-search-advanced-filters"
            className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors sm:text-xs cursor-pointer ${activeAdvancedCount > 0 || advancedOpen
              ? "border-[#2146f5]/40 bg-[#2146f5]/5 text-[#2146f5]"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
          >
            <Setting4 className="h-4 w-4" aria-hidden />
            {t("advancedFilters")}
            {activeAdvancedCount > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1.5 text-[10px] font-bold leading-none text-white">
                {activeAdvancedCount}
              </span>
            ) : null}
          </button>
        </div>

        {advancedOpen ? (
          <div
            id="employer-candidate-search-advanced-filters"
            className="mt-3 border-t border-slate-200 pt-3"
          >
            <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              <FilterSelect
                size="compact"
                label={t("filterEmploymentType")}
                value={employmentType}
                options={employmentTypeOptions}
                onChange={onEmploymentTypeChange}
                placeholder={t("filterSelectPlaceholder")}
              />
              <FilterSelect
                size="compact"
                label={t("filterEmploymentExtent")}
                value={employmentExtent}
                options={employmentExtentOptions}
                onChange={onEmploymentExtentChange}
                placeholder={t("filterSelectPlaceholder")}
              />
              <FilterSelect
                size="compact"
                label={t("filterGeographicFocus")}
                value={geographicFocus}
                options={geographicFocusOptions}
                onChange={onGeographicFocusChange}
                placeholder={t("filterSelectPlaceholder")}
              />
              <FilterSelect
                size="compact"
                label={t("filterLanguages")}
                value={languages}
                options={languageOptions}
                onChange={onLanguagesChange}
                placeholder={t("filterSelectPlaceholder")}
              />
              <FilterSelect
                size="compact"
                label={t("filterLeadTypes")}
                value={leadTypes}
                options={leadTypeOptions}
                onChange={onLeadTypesChange}
                placeholder={t("filterSelectPlaceholder")}
              />
              <FilterSelect
                size="compact"
                label={t("filterExperience")}
                value={experienceBracket}
                options={experienceOptions}
                onChange={onExperienceBracketChange}
                placeholder={t("filterSelectPlaceholder")}
              />
              <FilterSelect
                size="compact"
                label={t("filterCustomerTypes")}
                value={customerTypes}
                options={customerTypeOptions}
                onChange={onCustomerTypesChange}
                placeholder={t("filterSelectPlaceholder")}
              />
              <div className="text-right">
                <p className="mb-1.5 flex items-center justify-start gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  {t("minSalary")}
                </p>
                <input
                  value={minSalary}
                  onChange={(event) => onMinSalaryChange(event.target.value)}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 placeholder:text-slate-400 sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  placeholder={t("salaryPlaceholderExample")}
                  inputMode="numeric"
                  dir="rtl"
                />
              </div>
              <div className="text-right">
                <p className="mb-1.5 flex items-center justify-start gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  {t("maxSalary")}
                </p>
                <input
                  value={maxSalary}
                  onChange={(event) => onMaxSalaryChange(event.target.value)}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 placeholder:text-slate-400 sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  placeholder={t("salaryPlaceholderExampleMax")}
                  inputMode="numeric"
                  dir="rtl"
                />
              </div>
            </div>
            {activeAdvancedCount > 0 ? (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={clearAdvanced}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                  {t("clearAdvancedFilters")}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3.5 text-right sm:px-5"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-semibold leading-6 text-slate-900">{t("searchPolicy")}</p>
            <p className="mt-0.5 text-sm leading-6 text-slate-600 sm:text-[15px]">{t("searchPolicyBody")}</p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3.5 font-semibold leading-none text-slate-700">
              {t("activeFilters", { count: activeFilters })}
            </span>
            <span className="inline-flex h-8 items-center rounded-full bg-[#E6F8F5] px-3.5 font-semibold leading-none text-[#0f8f7d]">
              {t("matches", { count: resultsCount })}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
