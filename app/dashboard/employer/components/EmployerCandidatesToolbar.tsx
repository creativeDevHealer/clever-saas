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

const SORT_OPTIONS = ["לפי התאמה", "לפי תאריך", "לפי סטטוס"];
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
  const [sortValue, setSortValue] = useState("למיין לפי");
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

      <div className="mt-5 flex items-center justify-between" dir="rtl">
        <div className="text-right text-sm font-semibold">
          המועמדים שלי <span className="text-white/70">(9)</span>
        </div>

        <div className="flex items-center gap-3 flex-row-reverse" dir="ltr">
          <button
            className={`flex h-10 items-center rounded-full border border-white/30 px-5 text-sm ${
              archiveOnly ? "bg-white/20 text-white" : "bg-white/10 text-white/80"
            }`}
            type="button"
            aria-pressed={archiveOnly}
            onClick={toggleArchive}
          >
            ארכיון
          </button>

          <div className="relative">
            <button
              className="flex h-10 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 text-sm text-white/70"
              type="button"
              onClick={() => setSortOpen((prev) => !prev)}
              aria-expanded={sortOpen}
            >
              {sortValue}
              <ChevronDown
                className={`h-4 w-4 text-white/70 transition ${
                  sortOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {sortOpen ? (
              <div
                className="absolute right-0 top-12 z-20 w-44 rounded-2xl bg-white p-2 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-slate-100"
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
              className="flex h-10 items-center rounded-full border border-white/30 bg-white/10 px-5 text-sm text-white/70"
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-expanded={searchOpen}
            >
              חיפוש מועמדים
            </button>
            {searchOpen ? (
              <div className="absolute right-0 top-12 z-20 w-64 rounded-2xl bg-white p-3 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]">
                <input
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none"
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
