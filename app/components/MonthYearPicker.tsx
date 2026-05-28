"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { enUS, he } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown2, ArrowLeft2, ArrowRight2, Calendar2, TickSquare } from "@/lib/iconsax";

import HelpHint from "./HelpHint";
import RequiredAsterisk from "./RequiredAsterisk";

const POPOVER_MIN_VIEWPORT_SPACE = 340;
const MIN_YEAR = 1900;

function clampYear(y: number, maxYear: number) {
  return Math.min(maxYear, Math.max(MIN_YEAR, y));
}

type MonthYearPickerProps = {
  label: string;
  hint?: string;
  required?: boolean;
  monthValue: string;
  yearValue: string;
  onChange: (month: string, year: string) => void;
  disabled?: boolean;
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
  error?: boolean;
};

export function MonthYearPicker({
  label,
  hint,
  required = false,
  monthValue,
  yearValue,
  onChange,
  disabled = false,
  placeholder = "Select month & year",
  "aria-label": ariaLabel,
  className = "",
  error = false,
}: MonthYearPickerProps) {
  const locale = useLocale();
  const tPicker = useTranslations("monthYearPicker");
  const dateFnsLocale = locale === "he" ? he : enUS;
  const popoverDir = locale === "he" ? "rtl" : "ltr";

  const containerRef = useRef<HTMLDivElement>(null);
  const yearMenuRef = useRef<HTMLDivElement>(null);
  const yearListRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());

  const maxYear = useMemo(() => new Date().getFullYear() + 1, []);

  const parsedMonth = monthValue.trim() ? Number.parseInt(monthValue, 10) : NaN;
  const parsedYear = yearValue.trim() ? Number.parseInt(yearValue, 10) : NaN;
  const hasValid =
    !Number.isNaN(parsedMonth) &&
    parsedMonth >= 1 &&
    parsedMonth <= 12 &&
    !Number.isNaN(parsedYear) &&
    parsedYear >= MIN_YEAR;

  const displayValue = hasValid
    ? format(new Date(parsedYear, parsedMonth - 1, 1), "MMMM yyyy", { locale: dateFnsLocale })
    : placeholder;

  const yearOptions = useMemo(() => {
    const list: number[] = [];
    for (let y = MIN_YEAR; y <= maxYear; y++) list.push(y);
    return list;
  }, [maxYear]);

  const monthCells = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        month: i + 1,
        short: format(new Date(2000, i, 1), "MMM", { locale: dateFnsLocale }),
      })),
    [dateFnsLocale],
  );

  const closeDropdown = useCallback(() => {
    setYearMenuOpen(false);
    setIsOpen(false);
    setIsVisible(false);
    setTimeout(() => setShouldRender(false), 200);
  }, []);

  const openDropdown = useCallback(() => {
    setYearMenuOpen(false);
    const y = yearValue.trim() ? Number.parseInt(yearValue, 10) : NaN;
    if (!Number.isNaN(y) && y >= MIN_YEAR) {
      setViewYear(clampYear(y, maxYear));
    } else {
      setViewYear(clampYear(new Date().getFullYear(), maxYear));
    }
    if (containerRef.current && typeof window !== "undefined") {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      // `rect` is the trigger row only; open upward when the viewport has too little space below.
      setOpenUp(spaceBelow < POPOVER_MIN_VIEWPORT_SPACE);
    }
    setShouldRender(true);
    setIsOpen(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setIsVisible(true));
    });
  }, [yearValue, maxYear]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        closeDropdown();
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, closeDropdown]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (yearMenuOpen) {
        setYearMenuOpen(false);
      } else {
        closeDropdown();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, closeDropdown, yearMenuOpen]);

  useEffect(() => {
    if (!yearMenuOpen) return;
    const handleCloseYearMenu = (event: MouseEvent) => {
      if (yearMenuRef.current && !yearMenuRef.current.contains(event.target as Node)) {
        setYearMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleCloseYearMenu);
    return () => document.removeEventListener("mousedown", handleCloseYearMenu);
  }, [yearMenuOpen]);

  useEffect(() => {
    if (!yearMenuOpen || !yearListRef.current) return;
    const selected = yearListRef.current.querySelector(`[data-year="${viewYear}"]`);
    selected?.scrollIntoView({ block: "nearest" });
  }, [yearMenuOpen, viewYear]);

  const handleToggle = () => {
    if (disabled) return;
    if (isOpen) closeDropdown();
    else openDropdown();
  };

  const selectMonth = (m: number) => {
    onChange(String(m), String(viewYear));
    closeDropdown();
  };

  const buttonClass = `mt-2 flex h-10 w-full cursor-pointer items-center justify-between rounded-lg border px-3 text-sm text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`;

  return (
    <div className={className}>
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
        <span>
          {label}
          {required ? <RequiredAsterisk className="ms-0.5 text-rose-500" /> : null}
        </span>
        {hint ? <HelpHint hint={hint} /> : null}
      </span>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={handleToggle}
          disabled={disabled}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-label={ariaLabel ?? label}
          className={buttonClass}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <Calendar2 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <span className={hasValid ? "truncate text-slate-900" : "text-slate-400"}>
              {displayValue}
            </span>
          </span>
          <ArrowDown2
            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
        {shouldRender && (
          <div
            dir={popoverDir}
            role="dialog"
            aria-label={ariaLabel ?? label}
            className={`absolute left-0 right-0 z-50 w-full min-w-[min(100%,20rem)] rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_12px_40px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/5 transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible ? "translate-y-0 opacity-100" : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"}`}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <button
                type="button"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setViewYear((y) => clampYear(y - 1, maxYear))}
                aria-label={tPicker("previousYear")}
              >
                <ArrowLeft2 className="h-4 w-4 pointer-events-none" />
              </button>
              <div ref={yearMenuRef} className="relative min-w-0 flex-1">
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F6F8FC] py-2 pl-3 pr-3 text-sm font-semibold text-slate-900 shadow-sm transition hover:border-[#2146f5]/30 focus:border-[#2146f5]/40 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 relative"
                  onClick={() => setYearMenuOpen((open) => !open)}
                  aria-expanded={yearMenuOpen}
                  aria-haspopup="listbox"
                  aria-label={tPicker("selectYear")}
                >
                  <span className="min-w-0 text-left tabular-nums">{viewYear}</span>
                  <ArrowDown2
                    className={`absolute end-3 top-1/2 h-4 w-4 shrink-0 -translate-y-1/2 text-slate-500 transition-transform duration-200 pointer-events-none ${yearMenuOpen ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>
                {yearMenuOpen ? (
                  <div
                    ref={yearListRef}
                    role="listbox"
                    aria-label={tPicker("yearList")}
                    className="absolute left-0 right-0 z-[60] mt-1 max-h-40 overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-[0_10px_30px_rgba(15,23,42,0.15)] ring-1 ring-slate-900/5"
                  >
                    {yearOptions.map((y) => {
                      const selected = y === viewYear;
                      return (
                        <button
                          key={y}
                          type="button"
                          role="option"
                          data-year={y}
                          aria-selected={selected}
                          className={`flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-sm transition-colors ${selected
                            ? "bg-[#F4F7FF] font-semibold text-slate-900"
                            : "text-slate-700 hover:bg-slate-50"
                            }`}
                          onClick={() => {
                            setViewYear(clampYear(y, maxYear));
                            setYearMenuOpen(false);
                          }}
                        >
                          <span>{y}</span>
                          {selected ? <TickSquare className="h-4 w-4 shrink-0 text-[#2146f5]" /> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setViewYear((y) => clampYear(y + 1, maxYear))}
                aria-label={tPicker("nextYear")}
              >
                <ArrowRight2 className="h-4 w-4 pointer-events-none" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {monthCells.map(({ month, short }) => {
                const selected =
                  hasValid && parsedMonth === month && parsedYear === viewYear;
                return (
                  <button
                    key={month}
                    type="button"
                    onClick={() => selectMonth(month)}
                    className={`cursor-pointer rounded-xl px-2 py-2.5 text-sm font-medium transition ${selected
                      ? "bg-[#2146f5] text-white shadow-sm"
                      : "bg-slate-50 text-slate-700 hover:bg-[#EEF2FF] hover:text-[#2146f5]"
                      }`}
                  >
                    {short}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
