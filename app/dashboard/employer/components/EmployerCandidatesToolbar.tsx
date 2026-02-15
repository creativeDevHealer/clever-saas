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
  User,
} from "lucide-react";

const SORT_OPTIONS = ["החדש ביותר", "הישן ביותר", "אחוז התאמה"];
const AGENT_OPTIONS = [
  { key: "phone", label: "סוכן מכירות טלפוני", Icon: Phone },
  { key: "field", label: "סוכן מכירות שטח", Icon: Car },
  { key: "front", label: "סוכן מכירות פרונטלי", Icon: User },
  { key: "online", label: "סוכן מכירות אונליין", Icon: Monitor },
  { key: "commission", label: "סוכן מכירות לפי עמלה", Icon: BadgePercent },
];

export default function EmployerCandidatesToolbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [archiveOnly, setArchiveOnly] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortValue, setSortValue] = useState("מיון לפי");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [agentValue, setAgentValue] = useState("all");

  useEffect(() => {
    setSearchValue(searchParams.get("q") ?? "");
    setAgentValue(searchParams.get("agent") ?? "all");
  }, [searchParams]);

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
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
    updateParam("q", value);
  };

  const handleSortSelect = (value: string) => {
    setSortValue(value);
    setSortOpen(false);
    updateParam("sort", value);
  };

  const toggleArchive = () => {
    setArchiveOnly((prev) => {
      const next = !prev;
      updateParam("archive", next ? "1" : "");
      return next;
    });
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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4" dir="rtl">
        <div className="text-right text-sm font-semibold text-slate-900">
          המועמדים שלי <span className="text-slate-500">(9)</span>
        </div>

        <div className="flex flex-wrap items-center gap-3" dir="rtl">
          <button
            className={`flex h-10 items-center rounded-md border px-4 text-sm ${
              archiveOnly
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
            type="button"
            aria-pressed={archiveOnly}
            onClick={toggleArchive}
          >
            ארכיון
          </button>

          <div className="relative">
            <button
              className="flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm text-slate-700"
              type="button"
              onClick={() => setSortOpen((prev) => !prev)}
              aria-expanded={sortOpen}
            >
              {sortValue}
              <ChevronDown
                className={`h-4 w-4 text-slate-500 transition ${
                  sortOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {sortOpen ? (
              <div
                className="absolute right-0 top-12 z-20 w-44 rounded-xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]"
                dir="rtl"
              >
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-100"
                    type="button"
                    onClick={() => handleSortSelect(option)}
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
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-expanded={searchOpen}
            >
              חיפוש מועמדים
            </button>
            {searchOpen ? (
              <div className="absolute right-0 top-12 z-20 w-64 rounded-xl bg-white p-3 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]">
                <input
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none"
                  placeholder="חיפוש מועמדים"
                  dir="rtl"
                  value={searchValue}
                  onChange={handleSearchChange}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
