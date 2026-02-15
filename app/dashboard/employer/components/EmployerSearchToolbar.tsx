"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BadgePercent,
  Car,
  ChevronDown,
  LayoutGrid,
  Monitor,
  Phone,
  SlidersHorizontal,
  User,
} from "lucide-react";

const CHILDREN_OPTIONS = [
  "כל סוגי הלידים",
  "לידים חמים",
  "לידים קרים",
  "לידים מאגר עצמי",
];
const AUDIENCE_OPTIONS = ["כל הקהלים", "קהל פרטי", "קהל עסקי", "קהל מעורב"];
const EXPERIENCE_OPTIONS = ["ללא ניסיון", "1-2 שנים", "3-5 שנים", "5+ שנים"];
const SALARY_OPTIONS = ["₪5,000", "₪8,000", "₪10,000", "₪12,000"];
const AGENT_OPTIONS = [
  { key: "phone", label: "סוכן מכירות טלפוני", Icon: Phone },
  { key: "field", label: "סוכן מכירות שטח", Icon: Car },
  { key: "front", label: "סוכן מכירות פרונטלי", Icon: User },
  { key: "online", label: "סוכן מכירות אונליין", Icon: Monitor },
  { key: "commission", label: "סוכן מכירות לפי עמלה", Icon: BadgePercent },
];

export default function EmployerSearchToolbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [childrenValue, setChildrenValue] = useState("סוג לידים");
  const [audienceValue, setAudienceValue] = useState("סוג קהל");
  const [experienceValue, setExperienceValue] = useState("כמות ניסיון");
  const [salaryValue, setSalaryValue] = useState("שכר כולל החל מ-...");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [managerial, setManagerial] = useState(false);
  const [agentValue, setAgentValue] = useState("all");

  useEffect(() => {
    setChildrenValue(searchParams.get("children") ?? "סוג לידים");
    setAudienceValue(searchParams.get("audience") ?? "סוג קהל");
    setExperienceValue(searchParams.get("experience") ?? "כמות ניסיון");
    setSalaryValue(searchParams.get("salary") ?? "שכר כולל החל מ-...");
    setAgentValue(searchParams.get("agent") ?? "all");
  }, [searchParams]);

  const updateFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    const setOrDelete = (key: string, value: string, placeholder: string) => {
      if (value && value !== placeholder) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    };
    setOrDelete("children", childrenValue, "סוג לידים");
    setOrDelete("audience", audienceValue, "סוג קהל");
    setOrDelete("experience", experienceValue, "כמות ניסיון");
    setOrDelete("salary", salaryValue, "שכר כולל החל מ-...");
    if (availableOnly) {
      params.set("available", "1");
    } else {
      params.delete("available");
    }
    if (managerial) {
      params.set("managerial", "1");
    } else {
      params.delete("managerial");
    }
    if (agentValue !== "all") {
      params.set("agent", agentValue);
    } else {
      params.delete("agent");
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const updateAgent = (value: string) => {
    setAgentValue(value);
    setOpenDropdown(null);
  };

  const handleDropdown = (key: string) => {
    setOpenDropdown((prev) => (prev == key ? null : key));
  };

  const applyAdvanced = () => {
    setAdvancedOpen(false);
    updateFilters();
  };

  const allSelected = agentValue === "all";

  return (
    <section className="relative px-6 pb-6 pt-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-end gap-3" dir="rtl">
        <button
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition ${
            allSelected
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          type="button"
          onClick={() => updateAgent("all")}
          aria-pressed={allSelected}
        >
          <span>כל הסוכנים</span>
          <LayoutGrid className="h-4 w-4" />
        </button>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {AGENT_OPTIONS.map(({ key, label, Icon }) => {
            const active = agentValue === key;
            return (
              <button
                key={key}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
                type="button"
                onClick={() => updateAgent(key)}
                aria-pressed={active}
              >
                <span>{label}</span>
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-3" dir="rtl">
        <div className="relative">
          <button
            className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm text-slate-700"
            type="button"
            onClick={() => handleDropdown("children")}
          >
            {childrenValue}
          </button>
          {openDropdown === "children" ? (
            <div className="absolute right-0 top-12 z-20 w-48 rounded-xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]" dir="rtl">
              {CHILDREN_OPTIONS.map((option) => (
                <button
                  key={option}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-100"
                  type="button"
                  onClick={() => {
                    setChildrenValue(option);
                    setOpenDropdown(null);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="relative">
          <button
            className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm text-slate-700"
            type="button"
            onClick={() => handleDropdown("audience")}
          >
            {audienceValue}
          </button>
          {openDropdown == "audience" ? (
            <div className="absolute right-0 top-12 z-20 w-44 rounded-xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]" dir="rtl">
              {AUDIENCE_OPTIONS.map((option) => (
                <button
                  key={option}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-100"
                  type="button"
                  onClick={() => {
                    setAudienceValue(option);
                    setOpenDropdown(null);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="relative">
          <button
            className="flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm text-slate-700"
            type="button"
            onClick={() => handleDropdown("experience")}
          >
            {experienceValue}
            <ChevronDown className="h-4 w-4 text-slate-500" />
          </button>
          {openDropdown == "experience" ? (
            <div className="absolute right-0 top-12 z-20 w-44 rounded-xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]" dir="rtl">
              {EXPERIENCE_OPTIONS.map((option) => (
                <button
                  key={option}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-100"
                  type="button"
                  onClick={() => {
                    setExperienceValue(option);
                    setOpenDropdown(null);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="relative">
          <button
            className="flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm text-slate-700"
            type="button"
            onClick={() => handleDropdown("salary")}
          >
            {salaryValue}
            <ChevronDown className="h-4 w-4 text-slate-500" />
          </button>
          {openDropdown == "salary" ? (
            <div className="absolute right-0 top-12 z-20 w-40 rounded-xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]" dir="rtl">
              {SALARY_OPTIONS.map((option) => (
                <button
                  key={option}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-100"
                  type="button"
                  onClick={() => {
                    setSalaryValue(option);
                    setOpenDropdown(null);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="relative">
          <button
            className={`flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 ${
              advancedOpen ? "shadow-sm" : ""
            }`}
            type="button"
            onClick={() => setAdvancedOpen((prev) => !prev)}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          {advancedOpen ? (
            <div className="absolute left-0 top-12 z-20 w-72 rounded-xl bg-white p-4 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]" dir="rtl">
              <div className="space-y-3 text-sm">
                <label className="flex items-center justify-between gap-2">
                  <span>זמינות מיידית לתחילת עבודה</span>
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={availableOnly}
                    onChange={(event) => setAvailableOnly(event.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between gap-2">
                  <span>משרת ניהול</span>
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={managerial}
                    onChange={(event) => setManagerial(event.target.checked)}
                  />
                </label>
              </div>
              <button
                className="mt-4 w-full rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white"
                type="button"
                onClick={applyAdvanced}
              >
                אישור
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
