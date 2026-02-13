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

const CHILDREN_OPTIONS = ["כל הגילים", "גיל הרך", "ילדי יסודי", "נוער"];
const AUDIENCE_OPTIONS = ["כללי", "מכירות", "שירות", "טכני"];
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
  const [childrenValue, setChildrenValue] = useState("סוג ילדים");
  const [audienceValue, setAudienceValue] = useState("סוג קהל");
  const [experienceValue, setExperienceValue] = useState("רמת ניסיון");
  const [salaryValue, setSalaryValue] = useState("שכר כולל החל מ...");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [managerial, setManagerial] = useState(false);
  const [agentValue, setAgentValue] = useState("all");

  useEffect(() => {
    setChildrenValue(searchParams.get("children") ?? "סוג ילדים");
    setAudienceValue(searchParams.get("audience") ?? "סוג קהל");
    setExperienceValue(searchParams.get("experience") ?? "רמת ניסיון");
    setSalaryValue(searchParams.get("salary") ?? "שכר כולל החל מ...");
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
    setOrDelete("children", childrenValue, "סוג ילדים");
    setOrDelete("audience", audienceValue, "סוג קהל");
    setOrDelete("experience", experienceValue, "רמת ניסיון");
    setOrDelete("salary", salaryValue, "שכר כולל החל מ...");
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
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") {
      params.delete("agent");
    } else {
      params.set("agent", value);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const handleDropdown = (key: string) => {
    setOpenDropdown((prev) => (prev === key ? null : key));
  };

  const allSelected = agentValue === "all";

  return (
    <section className="relative px-8 pb-10 pt-6 text-white">
      <div className="flex items-center justify-end gap-6" dir="rtl">
        <button
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${
            allSelected
              ? "border border-white/70 bg-white/5 text-white"
              : "border border-transparent text-white/60 hover:text-white"
          }`}
          type="button"
          onClick={() => updateAgent("all")}
          aria-pressed={allSelected}
        >
          <span>כל הסוכנים</span>
          <LayoutGrid className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-4 text-sm">
          {AGENT_OPTIONS.map(({ key, label, Icon }) => {
            const active = agentValue === key;
            return (
              <button
                key={key}
                className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm transition ${
                  active
                    ? "border border-white/70 bg-white/5 text-white"
                    : "border border-transparent text-white/60 hover:text-white"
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

      <div className="mt-5 flex items-center justify-end" dir="rtl">
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              className="flex h-10 items-center rounded-full border border-white/30 bg-white/10 px-5 text-sm text-white/70"
              type="button"
              onClick={() => handleDropdown("children")}
            >
              {childrenValue}
            </button>
            {openDropdown === "children" ? (
              <div
                className="absolute right-0 top-12 z-20 w-48 rounded-2xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                {CHILDREN_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-slate-100"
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
              className="flex h-10 items-center rounded-full border border-white/30 bg-white/10 px-5 text-sm text-white/70"
              type="button"
              onClick={() => handleDropdown("audience")}
            >
              {audienceValue}
            </button>
            {openDropdown === "audience" ? (
              <div
                className="absolute right-0 top-12 z-20 w-44 rounded-2xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                {AUDIENCE_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-slate-100"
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
              className="flex h-10 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 text-sm text-white/70"
              type="button"
              onClick={() => handleDropdown("experience")}
            >
              {experienceValue}
              <ChevronDown className="h-4 w-4 text-white/70" />
            </button>
            {openDropdown === "experience" ? (
              <div
                className="absolute right-0 top-12 z-20 w-44 rounded-2xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                {EXPERIENCE_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-slate-100"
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
              className="flex h-10 items-center rounded-full border border-white/30 bg-white/10 px-5 text-sm text-white/70"
              type="button"
              onClick={() => handleDropdown("salary")}
            >
              {salaryValue}
            </button>
            {openDropdown === "salary" ? (
              <div
                className="absolute right-0 top-12 z-20 w-40 rounded-2xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                {SALARY_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-slate-100"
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
              className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white ${
                advancedOpen ? "bg-white/10" : ""
              }`}
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              aria-expanded={advancedOpen}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            {advancedOpen ? (
              <div
                className="absolute right-0 top-12 z-20 w-56 rounded-2xl bg-white p-4 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                <p className="text-sm font-semibold">מסננים מתקדמים</p>
                <label className="mt-3 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={availableOnly}
                    onChange={() => setAvailableOnly((prev) => !prev)}
                  />
                  <span>רק מועמדים זמינים</span>
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={managerial}
                    onChange={() => setManagerial((prev) => !prev)}
                  />
                  <span>כולל ניסיון ניהולי</span>
                </label>
                <button
                  className="mt-3 w-full rounded-xl bg-[#2146f5] py-2 text-sm font-semibold text-white"
                  type="button"
                  onClick={() => {
                    updateFilters();
                    setAdvancedOpen(false);
                  }}
                >
                  החל
                </button>
              </div>
            ) : null}
          </div>

          <button
            className="rounded-full bg-[#2146f5] px-8 py-2 text-sm font-semibold text-white"
            type="button"
            onClick={updateFilters}
          >
            חיפוש
          </button>
        </div>
      </div>
    </section>
  );
}
