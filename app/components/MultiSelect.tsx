"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const DROPDOWN_OPEN_UP_THRESHOLD = 250;
const ANIMATION_DURATION_MS = 200;

export type MultiSelectOption = { value: string; label: string };

type MultiSelectProps = {
  value: string[];
  options: MultiSelectOption[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  label?: string;
  className?: string;
  error?: boolean;
};

export function MultiSelect({
  value,
  options,
  onChange,
  placeholder = "Select",
  label,
  className = "",
  error = false,
}: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayValue =
    selectedOptions.length > 0 ? selectedOptions.map((opt) => opt.label).join(", ") : placeholder;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsVisible(true));
      });
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => setShouldRender(false), ANIMATION_DURATION_MS);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = typeof window !== "undefined" ? window.innerHeight - rect.bottom : 0;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
    setIsOpen(!isOpen);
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
        <label className="mb-1.5 block text-sm font-medium text-slate-700 text-right">{label}</label>
      ) : null}
      <button
        type="button"
        onClick={handleToggle}
        className={`flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 text-sm text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 focus:ring-offset-0 cursor-pointer ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"}`}
      >
        <span
          className={`min-w-0 flex-1 truncate text-right ${selectedOptions.length > 0 ? "text-slate-700" : "text-slate-400"}`}
          title={displayValue}
        >
          {displayValue}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {shouldRender && (
        <div
          role="listbox"
          dir="rtl"
          className={`absolute inset-x-0 z-40 max-h-60 w-full overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible ? "translate-y-0 opacity-100" : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"}`}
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
                className={`flex w-full items-center justify-between px-3 py-2.5 text-right text-sm cursor-pointer transition-colors ${selected ? "bg-[#F4F7FF] text-slate-900 font-medium" : "bg-white text-slate-700 hover:bg-slate-50"}`}
              >
                <span>{option.label}</span>
                {selected ? <Check className="h-4 w-4 shrink-0 text-[#2146f5]" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
