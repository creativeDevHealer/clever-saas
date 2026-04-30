"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown2, TickSquare } from "@/lib/iconsax";
import { useTranslations } from "next-intl";

const DROPDOWN_OPEN_UP_THRESHOLD = 250;

export type ProfileSelectOption = { value: string; label: string; i18nKey?: string };

type ProfileSelectProps = {
  value: string;
  options: ProfileSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
  buttonClassName?: string;
};

export function ProfileSelect({
  value,
  options,
  onChange,
  placeholder = "Select",
  "aria-label": ariaLabel,
  className = "",
  buttonClassName = "",
}: ProfileSelectProps) {
  const tm = useTranslations("matchingCriteria");
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);

  const optionLabel = (opt: ProfileSelectOption) => {
    if (!opt.i18nKey) return opt.label;
    try {
      return tm(opt.i18nKey as never);
    } catch {
      return opt.label;
    }
  };
  const selectedOption = options.find((opt) => opt.value === value);
  const displayValue = selectedOption ? optionLabel(selectedOption) : placeholder;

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
        }, 200);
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
    if (!isOpen && containerRef.current && typeof window !== "undefined") {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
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
    }, 200);
  };

  const defaultButtonClass = "mt-2 flex h-10 w-full items-center justify-between rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 cursor-pointer";
  const defaultContainerClass = "relative";

  return (
    <div ref={containerRef} className={`${defaultContainerClass} ${className}`}>
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className={buttonClassName || defaultButtonClass}
      >
        <span className={selectedOption ? "text-slate-900" : "text-slate-400"}>{displayValue}</span>
        <ArrowDown2
          className={`h-4 w-4 text-slate-400 transition-transform duration-200 shrink-0 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {shouldRender && (
        <div
          role="listbox"
          className={`absolute left-0 z-50 w-full max-h-60 overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible ? "translate-y-0 opacity-100" : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"}`}
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  if (hideTimerRef.current) {
                    window.clearTimeout(hideTimerRef.current);
                    hideTimerRef.current = null;
                  }
                  onChange(option.value);
                  setIsOpen(false);
                  setIsVisible(false);
                  hideTimerRef.current = window.setTimeout(() => {
                    setShouldRender(false);
                    hideTimerRef.current = null;
                  }, 200);
                }}
                role="option"
                aria-selected={selected}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${selected ? "bg-[#F4F7FF] text-slate-900 font-medium" : "bg-white text-slate-700 hover:bg-slate-50"}`}
              >
                <span>{optionLabel(option)}</span>
                {selected && <TickSquare className="h-4 w-4 text-[#2146f5] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
