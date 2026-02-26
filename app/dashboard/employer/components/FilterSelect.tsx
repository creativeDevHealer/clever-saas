"use client";

import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type Option = {
  value: string;
  label: string;
};

type FilterSelectProps = {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  LeadingIcon?: LucideIcon;
  placeholder?: string;
  className?: string;
};

export default function FilterSelect({
  label,
  value,
  options,
  onChange,
  LeadingIcon,
  placeholder = "Select",
  className = "",
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedLabel = useMemo(
    () => options.find((option) => option.value === value)?.label ?? "",
    [options, value],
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

  return (
    <div ref={containerRef} className={`relative text-right ${className}`} dir="rtl">
      <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        {label}
        {LeadingIcon ? <LeadingIcon className="h-3.5 w-3.5" /> : null}
      </p>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-11 w-full items-center justify-between rounded-[10px] border border-slate-300 bg-[#FCFCFD] px-3 text-sm text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)]"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`}
        />
        <span className={selectedLabel ? "text-slate-700" : "text-slate-400"}>
          {selectedLabel || placeholder}
        </span>
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-1 w-full overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-[0_10px_20px_rgba(15,23,42,0.12)]">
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
                className={`flex w-full items-center justify-between px-3 py-2.5 text-sm ${
                  selected
                    ? "bg-[#F4F7FF] text-slate-900"
                    : "bg-white text-slate-700 hover:bg-slate-50"
                }`}
                role="option"
                aria-selected={selected}
              >
                <span>{selected ? <Check className="h-4 w-4 text-slate-500" /> : null}</span>
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
