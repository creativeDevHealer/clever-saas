"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDown2, TickSquare } from "@/lib/iconsax";

const DROPDOWN_OPEN_UP_THRESHOLD = 250;

export type AutocompleteOption = {
  value: string;
  label: string;
  /** Extra strings used for filtering and exact commit (e.g. alternate languages). */
  searchAliases?: string[];
};

type AutocompleteProps = {
  value: string;
  onChange: (value: string) => void;
  options: AutocompleteOption[];
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
  inputClassName?: string;
  allowCustomValue?: boolean;
  disabled?: boolean;
  dir?: "rtl" | "ltr";
};

function normalize(s: string) {
  return s.trim().toLowerCase();
}

function optionMatchesQuery(o: AutocompleteOption, q: string): boolean {
  if (!q) return true;
  if (normalize(o.label).includes(q) || normalize(o.value).includes(q)) return true;
  const aliases = o.searchAliases;
  if (!aliases?.length) return false;
  return aliases.some((a) => normalize(a).includes(q));
}

function filterOptions(options: AutocompleteOption[], query: string): AutocompleteOption[] {
  const q = normalize(query);
  if (!q) return options;
  return options.filter((o) => optionMatchesQuery(o, q));
}

export function Autocomplete({
  value,
  onChange,
  options,
  placeholder = "",
  "aria-label": ariaLabel,
  className = "",
  inputClassName = "",
  allowCustomValue = false,
  disabled = false,
  dir,
}: AutocompleteProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const [inputValue, setInputValue] = useState(() => {
    if (selectedOption) return selectedOption.label;
    return value || "";
  });
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);

  const prevValueRef = useRef(value);
  useEffect(() => {
    if (value !== prevValueRef.current) {
      prevValueRef.current = value;
      const opt = options.find((o) => o.value === value);
      setInputValue(opt?.label ?? value ?? "");
    }
  }, [value, options]);

  const filtered = useMemo(() => filterOptions(options, inputValue), [options, inputValue]);

  useEffect(() => {
    if (highlightIndex >= filtered.length) {
      setHighlightIndex(filtered.length > 0 ? filtered.length - 1 : -1);
    }
  }, [filtered.length, highlightIndex]);

  const commitOrRevert = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      onChange("");
      setInputValue("");
      return;
    }
    const exact = options.find((o) => {
      if (normalize(o.label) === normalize(trimmed) || normalize(o.value) === normalize(trimmed)) {
        return true;
      }
      return o.searchAliases?.some((a) => normalize(a) === normalize(trimmed)) ?? false;
    });
    if (exact) {
      onChange(exact.value);
      setInputValue(exact.label);
      return;
    }
    if (allowCustomValue) {
      onChange(trimmed);
      return;
    }
    const opt = options.find((o) => o.value === value);
    setInputValue(opt?.label ?? (value ? value : ""));
  }, [allowCustomValue, inputValue, onChange, options, value]);

  useEffect(() => {
    if (!isOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setIsOpen(false);
        setHighlightIndex(-1);
        commitOrRevert();
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [isOpen, commitOrRevert]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsVisible(true));
      });
    } else {
      setIsVisible(false);
      const t = setTimeout(() => setShouldRender(false), 200);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || highlightIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-ac-index="${highlightIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [highlightIndex, isOpen]);

  const updateOpenDirection = () => {
    if (containerRef.current && typeof window !== "undefined") {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
  };

  const openPanel = () => {
    if (disabled) return;
    updateOpenDirection();
    setIsOpen(true);
  };

  const selectOption = (opt: AutocompleteOption) => {
    onChange(opt.value);
    setInputValue(opt.label);
    setIsOpen(false);
    setHighlightIndex(-1);
    inputRef.current?.focus();
  };

  const defaultShell =
    "mt-2 flex h-10 w-full items-stretch rounded-lg border border-slate-200 bg-[#F6F8FC] focus-within:outline-none focus-within:ring-2 focus-within:ring-[#2146f5]/20";
  const defaultInput =
    "min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className={`${defaultShell} ${inputClassName}`}>
        <input
          ref={inputRef}
          type="text"
          dir={dir}
          disabled={disabled}
          value={inputValue}
          placeholder={placeholder}
          aria-label={ariaLabel}
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-controls={shouldRender ? listId : undefined}
          aria-activedescendant={
            isOpen && highlightIndex >= 0 ? `${listId}-opt-${highlightIndex}` : undefined
          }
          className={defaultInput}
          onChange={(e) => {
            setInputValue(e.target.value);
            openPanel();
            setHighlightIndex(-1);
          }}
          onFocus={() => {
            openPanel();
          }}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!isOpen) openPanel();
              setHighlightIndex((i) => {
                if (filtered.length === 0) return -1;
                if (i < 0) return 0;
                return i < filtered.length - 1 ? i + 1 : i;
              });
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              if (!isOpen) openPanel();
              setHighlightIndex((i) => {
                if (filtered.length === 0) return -1;
                return i <= 0 ? -1 : i - 1;
              });
            } else if (e.key === "Enter") {
              if (isOpen && highlightIndex >= 0 && filtered[highlightIndex]) {
                e.preventDefault();
                selectOption(filtered[highlightIndex]);
              }
            } else if (e.key === "Escape") {
              e.preventDefault();
              setIsOpen(false);
              setHighlightIndex(-1);
              const opt = options.find((o) => o.value === value);
              setInputValue(opt?.label ?? (value ? value : ""));
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={ariaLabel ? `${ariaLabel} — open list` : "Open list"}
          className="flex shrink-0 items-center justify-center px-2 text-slate-400 hover:text-slate-600 disabled:opacity-50"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (isOpen) {
              setIsOpen(false);
              setHighlightIndex(-1);
              commitOrRevert();
            } else {
              openPanel();
              inputRef.current?.focus();
            }
          }}
        >
          <ArrowDown2
            className={`h-4 w-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {shouldRender && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          className={`absolute left-0 z-50 w-full max-h-60 overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible ? "translate-y-0 opacity-100" : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"}`}
        >
          {filtered.length === 0 ? (
            <div className="px-4 py-3 text-sm text-slate-500">No matches</div>
          ) : (
            filtered.map((option, idx) => {
              const selected = option.value === value;
              const active = idx === highlightIndex;
              return (
                <button
                  key={option.value}
                  type="button"
                  id={`${listId}-opt-${idx}`}
                  data-ac-index={idx}
                  role="option"
                  aria-selected={selected}
                  className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm cursor-pointer transition-colors ${active
                    ? "bg-slate-100 text-slate-900"
                    : selected
                      ? "bg-[#F4F7FF] text-slate-900 font-medium"
                      : "bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  onMouseEnter={() => setHighlightIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(option);
                  }}
                >
                  <span>{option.label}</span>
                  {selected && <TickSquare className="h-4 w-4 shrink-0 text-[#2146f5]" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
