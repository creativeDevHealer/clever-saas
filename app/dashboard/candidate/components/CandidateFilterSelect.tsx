"use client";

import { Check, ChevronDown } from "lucide-react";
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
};

export default function CandidateFilterSelect({
  value,
  options,
  onChange,
  placeholder = "Select",
  className = "",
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

  return (
    <div ref={containerRef} className={`relative text-right ${className}`} dir="rtl">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-left text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 cursor-pointer"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className={value && value !== "all" ? "text-slate-700" : "text-slate-400"}>
          {selectedLabel}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div className="absolute left-0 z-40 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_20px_rgba(15,23,42,0.12)]">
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
                className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm ${selected
                  ? "bg-[#F4F7FF] text-slate-900"
                  : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                role="option"
                aria-selected={selected}
              >
                <span>{option.label}</span>
                {selected ? <Check className="h-4 w-4 text-slate-500" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
