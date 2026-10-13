"use client";

import { ArrowDown2, TickSquare } from "@/lib/iconsax";
import { useEffect, useMemo, useRef, useState } from "react";

type Option = {
  value: string;
  label: string;
};

type CandidateFilterSelectProps = {
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  size?: "default" | "compact";
};

export default function CandidateFilterSelect({
  value,
  options,
  onChange,
  placeholder = "Select",
  className = "",
  size = "default",
}: CandidateFilterSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedLabel = useMemo(
    () => options.find((option) => option.value === value)?.label ?? placeholder,
    [options, value, placeholder],
  );

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, []);

  const isCompact = size === "compact";
  const btnClass = isCompact
    ? "flex h-8 w-full min-w-0 items-center justify-between gap-1 rounded-lg border border-slate-200 bg-white px-2 text-left text-sm text-slate-700 sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 cursor-pointer"
    : "flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-left text-base text-slate-700 sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 cursor-pointer";
  const listClass = isCompact
    ? "absolute left-0 z-40 mt-1 max-h-60 w-full overflow-y-auto overflow-x-hidden rounded-lg border border-slate-200 bg-white shadow-[0_10px_20px_rgba(15,23,42,0.12)]"
    : "absolute left-0 z-40 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_20px_rgba(15,23,42,0.12)]";
  const optClass = isCompact
    ? "flex w-full items-center justify-between px-2 py-2 text-left text-sm sm:text-xs"
    : "flex w-full items-center justify-between px-3 py-2.5 text-left text-base sm:text-sm";
  const chevronClass = isCompact
    ? `h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`
    : `h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`;
  const checkClass = isCompact ? "h-3.5 w-3.5 text-slate-500" : "h-4 w-4 text-slate-500";

  return (
    <div ref={containerRef} className={`relative min-w-0 text-right ${className}`} dir="rtl">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={btnClass}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className={`min-w-0 truncate ${value && value !== "all" ? "text-slate-700" : "text-slate-400"}`}>
          {selectedLabel}
        </span>
        <ArrowDown2 className={chevronClass} />
      </button>

      {open ? (
        <div className={listClass}>
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`${optClass} ${selected
                  ? "bg-[#F4F7FF] text-slate-900"
                  : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                role="option"
                aria-selected={selected}
              >
                <span className="min-w-0 text-right">{option.label}</span>
                {selected ? <TickSquare className={checkClass} /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
