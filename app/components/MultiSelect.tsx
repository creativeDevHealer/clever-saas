"use client";

import { ArrowDown2, TickSquare } from "@/lib/iconsax";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import HelpHint from "./HelpHint";
import RequiredAsterisk from "./RequiredAsterisk";

// Preferred panel height. Used when there's enough space below the
// trigger; otherwise we shrink to fit the available viewport room.
const DROPDOWN_PREFERRED_HEIGHT = 240;
// Floor for the panel height — below this, options are too cramped to
// be usable, so we'd rather open in the other direction.
const DROPDOWN_MIN_USABLE_HEIGHT = 160;
// Distance kept between the panel edge and the viewport edge.
const DROPDOWN_VIEWPORT_PADDING = 12;
const ANIMATION_DURATION_MS = 200;

export type MultiSelectOption = { value: string; label: string; i18nKey?: string };

type MultiSelectProps = {
  value: string[];
  options: MultiSelectOption[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  label?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  error?: boolean;
};

export function MultiSelect({
  value,
  options,
  onChange,
  placeholder = "Select",
  label,
  hint,
  required = false,
  className = "",
  error = false,
}: MultiSelectProps) {
  const tm = useTranslations("matchingCriteria");
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [panelMaxHeight, setPanelMaxHeight] = useState<number>(DROPDOWN_PREFERRED_HEIGHT);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const optionLabel = (opt: MultiSelectOption) => {
    if (!opt.i18nKey) return opt.label;
    try {
      return tm(opt.i18nKey as never);
    } catch {
      return opt.label;
    }
  };
  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayTitle =
    selectedOptions.length > 0
      ? selectedOptions.map((opt) => optionLabel(opt)).join(", ")
      : placeholder;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        if (hideTimerRef.current) {
          window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        setIsOpen(false);
        setIsVisible(false);
        hideTimerRef.current = window.setTimeout(() => {
          setShouldRender(false);
          hideTimerRef.current = null;
        }, ANIMATION_DURATION_MS);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);
  useEffect(() => {
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  const handleToggle = () => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 0;
      const spaceBelow = Math.max(0, viewportHeight - rect.bottom - DROPDOWN_VIEWPORT_PADDING);
      const spaceAbove = Math.max(0, rect.top - DROPDOWN_VIEWPORT_PADDING);
      // Prefer opening downward when there's enough room (or when down has
      // more room than up). Only flip upward when up has materially more
      // space AND that space is actually usable.
      const flipUp =
        spaceBelow < DROPDOWN_MIN_USABLE_HEIGHT && spaceAbove > spaceBelow;
      const available = flipUp ? spaceAbove : spaceBelow;
      setOpenUp(flipUp);
      setPanelMaxHeight(Math.min(DROPDOWN_PREFERRED_HEIGHT, Math.max(80, available)));
      setShouldRender(true);
      setIsOpen(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsVisible(true));
      });
      return;
    }
    setIsOpen(false);
    setIsVisible(false);
    hideTimerRef.current = window.setTimeout(() => {
      setShouldRender(false);
      hideTimerRef.current = null;
    }, ANIMATION_DURATION_MS);
  };

  const toggleOption = (optionValue: string) => {
    if (value.includes(optionValue)) {
      onChange(value.filter((v) => v !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`} dir="rtl">
      {label ? (
        <label className="mb-1.5 flex items-center justify-start gap-1.5 text-sm font-medium text-slate-700 text-right">
          <span>
            {label}
            {required ? <RequiredAsterisk className="ms-0.5 text-rose-500" /> : null}
          </span>
          {hint ? <HelpHint hint={hint} /> : null}
        </label>
      ) : null}
      <button
        type="button"
        onClick={handleToggle}
        dir="rtl"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        title={displayTitle}
        className={`flex min-h-11 w-full min-w-0 flex-wrap items-center justify-start gap-1.5 rounded-xl border px-3 py-1.5 text-sm text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 focus:ring-offset-0 cursor-pointer ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
      >
        {selectedOptions.length > 0 ? (
          selectedOptions.map((opt) => (
            <span
              key={opt.value}
              dir="rtl"
              className="inline-flex items-center gap-1 rounded-md bg-[#EEF1FF] px-2 py-0.5 text-xs font-medium text-[#2146f5]"
            >
              {optionLabel(opt)}
              <span
                role="button"
                tabIndex={0}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleOption(opt.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    toggleOption(opt.value);
                  }
                }}
                aria-label={`remove ${optionLabel(opt)}`}
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#2146f5]/70 transition hover:bg-[#2146f5]/15 hover:text-[#2146f5] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </span>
            </span>
          ))
        ) : (
          <span className="min-w-0 flex-1 truncate text-right text-slate-400">{placeholder}</span>
        )}
        <ArrowDown2
          className={`ms-auto h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {shouldRender && (
        <div
          role="listbox"
          aria-multiselectable="true"
          dir="rtl"
          style={{ maxHeight: `${panelMaxHeight}px` }}
          className={`absolute inset-x-0 z-40 w-full overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible ? "translate-y-0 opacity-100" : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"}`}
        >
          {options.map((option) => {
            const selected = value.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => toggleOption(option.value)}
                className={`flex w-full items-center gap-2 px-3 py-2.5 text-sm transition-colors cursor-pointer ${selected ? "bg-[#F4F7FF] text-slate-900 font-medium" : "bg-white text-slate-700 hover:bg-slate-50"}`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${selected ? "border-[#2146f5] bg-[#2146f5]" : "border-slate-300 bg-white"}`}
                  aria-hidden
                >
                  {selected ? <TickSquare className="h-3 w-3 text-white" strokeWidth={3} /> : null}
                </span>
                <span className="flex-1 text-right">{optionLabel(option)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
