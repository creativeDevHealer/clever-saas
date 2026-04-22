"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, Circle, ListChecks, X } from "lucide-react";

type Role = "CANDIDATE" | "EMPLOYER";

type ItemKey =
  // Candidate
  | "mandatory"
  | "experience"
  | "assessment"
  // Employer
  | "companyProfile"
  | "businessBilling"
  | "companyRegistration"
  | "paymentSubscription";

type PayloadItem = {
  key: ItemKey;
  completed: boolean;
};

type Payload = {
  role: Role;
  items: PayloadItem[];
  completed: number;
  total: number;
};

type Props = {
  /** Role of the current user. Widget does nothing if role doesn't match its fetched payload. */
  role: Role;
  /** Paths on which the widget should hide (e.g. profile pages that render an inline version). */
  hideOnPaths?: string[];
};

const CANDIDATE_LABEL_KEYS: Record<string, string> = {
  mandatory: "checklistMandatory",
  experience: "checklistExperience",
  assessment: "checklistAssessment",
};

const EMPLOYER_LABEL_KEYS: Record<string, string> = {
  companyProfile: "checklistCompanyProfile",
  businessBilling: "checklistBusinessBilling",
  companyRegistration: "checklistCompanyRegistration",
  paymentSubscription: "checklistPaymentSubscription",
};

// Each item maps to a profile page URL plus an in-page hash that matches an
// `id="profile-…"` anchor on the destination page. Clicking the item navigates
// there and the profile page scrolls to the anchor on hashchange.
const CANDIDATE_ITEM_HREFS: Record<string, string> = {
  mandatory: "/dashboard/candidate/profile#profile-mandatory",
  experience: "/dashboard/candidate/profile#profile-experience",
  assessment: "/dashboard/candidate/profile#profile-assessment",
};

const EMPLOYER_ITEM_HREFS: Record<string, string> = {
  companyProfile: "/dashboard/employer/profile#profile-company",
  businessBilling: "/dashboard/employer/profile#profile-billing",
  companyRegistration: "/dashboard/employer/profile#profile-registration",
  paymentSubscription: "/dashboard/employer/profile#profile-billing",
};

const STORAGE_KEY_CANDIDATE = "clever-candidate-shell-checklist-expanded";
const STORAGE_KEY_EMPLOYER = "clever-employer-shell-checklist-expanded";

export default function ProfileChecklistWidget({ role, hideOnPaths = [] }: Props) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const tCandidate = useTranslations("candidateProfile");
  const tEmployer = useTranslations("employerProfile");

  const storageKey = role === "CANDIDATE" ? STORAGE_KEY_CANDIDATE : STORAGE_KEY_EMPLOYER;
  const labelKeys = role === "CANDIDATE" ? CANDIDATE_LABEL_KEYS : EMPLOYER_LABEL_KEYS;
  const itemHrefs = role === "CANDIDATE" ? CANDIDATE_ITEM_HREFS : EMPLOYER_ITEM_HREFS;
  const t = role === "CANDIDATE" ? tCandidate : tEmployer;

  const [payload, setPayload] = useState<Payload | null>(null);
  const [expanded, setExpanded] = useState(false);

  // Restore expanded state from localStorage on mount.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored === "true") setExpanded(true);
      else if (stored === "false") setExpanded(false);
      else setExpanded(true); // default: expanded
    } catch {
      setExpanded(true);
    }
  }, [storageKey]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/profile-completion", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as Payload;
      if (data.role === role) {
        setPayload(data);
      }
    } catch {
      /* silently ignore network errors */
    }
  }, [role]);

  useEffect(() => {
    void load();
    // Also refetch on path changes — the shell persists across navigations,
    // so completion status must refresh as user moves between pages.
  }, [load, pathname]);

  // Refetch when profile/onboarding/assessment writes happen elsewhere.
  useEffect(() => {
    const handler = () => {
      void load();
    };
    window.addEventListener("clever-profile-updated", handler);
    return () => window.removeEventListener("clever-profile-updated", handler);
  }, [load]);

  // Hide on explicit paths (e.g. profile page renders its own inline widget).
  const shouldHide = hideOnPaths.some((prefix) => pathname.startsWith(prefix));
  if (shouldHide) return null;

  if (!payload) return null;
  // Hide once fully complete — reduces noise for established users.
  if (payload.completed === payload.total) return null;

  const remaining = payload.total - payload.completed;
  const progressPercent = payload.total > 0
    ? Math.round((payload.completed / payload.total) * 100)
    : 0;

  const setExpandedPersisted = (value: boolean) => {
    setExpanded(value);
    try {
      localStorage.setItem(storageKey, value ? "true" : "false");
    } catch {
      /* ignore */
    }
  };

  const handleItemClick = (key: ItemKey) => {
    const href = itemHrefs[key];
    if (!href) return;
    router.push(href);
  };

  return (
    <div
      className="pointer-events-none fixed bottom-6 left-10 z-40 h-14 w-14 overflow-visible"
      aria-live="polite"
    >
      <div
        className={`absolute bottom-0 left-0 w-[360px] max-w-[calc(100vw-3rem)] origin-bottom-left overflow-hidden rounded-2xl border border-slate-300/80 bg-slate-50 p-5 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          expanded
            ? "pointer-events-auto z-20 translate-y-0 scale-100 opacity-100"
            : "pointer-events-none z-0 translate-y-2 scale-[0.94] opacity-0"
        }`}
        role="region"
        aria-label={t("checklistTitle")}
        aria-hidden={!expanded}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xl font-semibold leading-tight text-slate-900">
              {t("checklistTitle")}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500">
              {t("checklistProgress", {
                done: payload.completed,
                completed: payload.completed,
                total: payload.total,
              } as any)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpandedPersisted(false)}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
            aria-label="Collapse"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t("checklistTitle")}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#2146f5] to-[#4f6dff] transition-[width] duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="mt-1 text-[11px] font-medium text-slate-500">{progressPercent}%</p>

        <div className="mt-4 space-y-2">
          {payload.items.map((item, index) => {
            const labelKey = labelKeys[item.key];
            const label = labelKey ? t(labelKey) : item.key;
            const clickable = Boolean(itemHrefs[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleItemClick(item.key)}
                disabled={!clickable}
                className={`group flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-right transition-colors ${
                  item.completed
                    ? "border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80"
                    : "border-slate-200 bg-slate-50/90 hover:border-[#2146f5]/40 hover:bg-white"
                } ${clickable ? "cursor-pointer" : "cursor-default"} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40`}
              >
                <p
                  className={`text-sm ${
                    item.completed ? "font-semibold text-slate-900" : "text-slate-600 group-hover:text-slate-900"
                  }`}
                >
                  {index + 1}. {label}
                </p>
                {item.completed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#2146f5]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setExpandedPersisted(true)}
        className={`absolute bottom-0 left-0 flex h-14 w-14 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer ${
          expanded
            ? "pointer-events-none z-0 scale-90 opacity-0"
            : "pointer-events-auto z-20 scale-100 opacity-100"
        }`}
        aria-label={t("checklistTitle")}
      >
        <ListChecks className="h-6 w-6" aria-hidden />
        {remaining > 0 ? (
          <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1 text-[10px] font-bold leading-none text-white">
            {remaining}
          </span>
        ) : null}
      </button>
    </div>
  );
}
