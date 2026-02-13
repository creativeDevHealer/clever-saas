"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BadgePercent,
  CalendarDays,
  Car,
  ChevronDown,
  LayoutGrid,
  Monitor,
  Phone,
  Search,
  SlidersHorizontal,
  User,
} from "lucide-react";

const SORT_NONE = "ללא מיון";
const SORT_OPTIONS = [SORT_NONE, "החדש ביותר", "הישן ביותר"];
const AGENT_OPTIONS = [
  { key: "phone", label: "סוכן מכירות טלפוני", Icon: Phone },
  { key: "field", label: "סוכן מכירות שטח", Icon: Car },
  { key: "front", label: "סוכן מכירות פרונטלי", Icon: User },
  { key: "online", label: "סוכן מכירות אונליין", Icon: Monitor },
  { key: "commission", label: "סוכן מכירות לפי עמלה", Icon: BadgePercent },
];

export default function EmployerAdsToolbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState("");
  const [sortOpen, setSortOpen] = useState(false);
  const [sortValue, setSortValue] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [agentValue, setAgentValue] = useState("all");

  useEffect(() => {
    setSearchValue(searchParams.get("q") ?? "");
    setAgentValue(searchParams.get("agent") ?? "all");
    setSortValue(searchParams.get("sort") ?? "");
  }, [searchParams]);

  const updateQuery = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set("q", value);
    } else {
      params.delete("q");
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const updateAgent = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") {
      params.delete("agent");
    } else {
      params.set("agent", value);
    }
    setAgentValue(value);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const handleSearchChange = (event: { target: HTMLInputElement }) => {
    const value = event.target.value;
    setSearchValue(value);
    updateQuery(value);
  };

  const handleSortSelect = (value: string) => {
    setSortOpen(false);
    const params = new URLSearchParams(searchParams.toString());
    if (value === SORT_NONE) {
      setSortValue("");
      params.delete("sort");
    } else {
      setSortValue(value);
      params.set("sort", value);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const clearFilters = () => {
    setFiltersOpen(false);
  };

  const allSelected = agentValue === "all";

  return (
    <section className="relative px-8 pb-10 pt-6 text-white">
      <div className="flex items-center justify-end gap-6" dir="rtl">
        <button
          className={`flex items-center gap-2 rounded-full px-4 py-2 transition ${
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
                className={`flex items-center gap-2 rounded-full px-4 py-2 transition ${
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

      <div className="mt-4 flex items-center justify-between" dir="rtl">
        <div className="text-right text-sm font-semibold">
          המודעות שלי <span className="text-white/70">(10)</span>
        </div>

        <div className="flex items-center gap-3 flex-row-reverse" dir="ltr">
          <div className="relative">
            <button
              className="flex h-10 items-center rounded-full border border-white/30 bg-white/10 px-4 text-sm text-white/70"
              type="button"
              onClick={() => setSortOpen((prev) => !prev)}
              aria-expanded={sortOpen}
            >
              <span>{sortValue || "מיון לפי"}</span>
              <ChevronDown
                className={`ml-2 h-4 w-4 text-white/70 transition ${
                  sortOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {sortOpen ? (
              <div
                className="absolute right-0 top-12 z-20 w-48 rounded-2xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-slate-100"
                    type="button"
                    onClick={() => handleSortSelect(option)}
                  >
                    <span>{option}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="relative flex h-10 w-72 items-center rounded-full border border-white/30 bg-white/10 px-4 text-sm text-white/70">
            <Search className="absolute right-4 h-4 w-4 text-white/60" />
            <input
              className="w-full bg-transparent pl-4 pr-10 text-right text-sm text-white/80 placeholder:text-white/40 focus:outline-none"
              placeholder="חיפוש מודעה..."
              dir="rtl"
              value={searchValue}
              onChange={handleSearchChange}
            />
          </div>

          <div className="relative">
            <button
              className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white ${
                filtersOpen ? "bg-white/10" : ""
              }`}
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            <div
              className={`absolute left-0 top-12 z-20 w-[320px] rounded-2xl bg-white p-4 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)] ${
                filtersOpen ? "block" : "hidden"
              }`}
            >
              <div
                className="flex items-center justify-between text-sm font-semibold"
                dir="rtl"
              >
                <span>מסננים</span>
              </div>

              <div className="mt-4 space-y-4 text-sm" dir="rtl">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">תאריך פרסום מודעה</p>
                    <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <span>24/12/24</span>
                      <CalendarDays className="h-4 w-4 text-slate-400" />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">תוקף מודעה</p>
                    <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <span>24/12/24</span>
                      <CalendarDays className="h-4 w-4 text-slate-400" />
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-500">סטטוס מודעה</p>
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <span>הכל</span>
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">שכר משרה</p>
                    <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-400">
                      עד מחיר
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">שכר משרה</p>
                    <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-400">
                      ממחיר
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-500">אזור</p>
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <span>הכל</span>
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  </div>
                </div>

                <button
                  className="mt-2 w-full rounded-xl bg-[#2146f5] py-2 text-sm font-semibold text-white"
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                >
                  אישור
                </button>
                <button
                  className="w-full text-xs text-[#2146f5]"
                  type="button"
                  onClick={clearFilters}
                >
                  ניקוי מסננים
                </button>
              </div>
            </div>
          </div>

          <button
            className="rounded-full bg-[#2146f5] px-6 py-2 text-sm font-semibold text-white"
            type="button"
          >
            + יצירת מודעה חדשה
          </button>
        </div>
      </div>
    </section>
  );
}
