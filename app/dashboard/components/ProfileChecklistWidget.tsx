"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft2, Minus, Status, TaskSquare, TickCircle } from "@/lib/iconsax";

import ProfileScoreRing from "./ProfileScoreRing";
import { samePageHash, scrollToProfileTarget } from "./profile-nav";

type Role = "CANDIDATE" | "EMPLOYER";

type ItemKey =
  // Candidate
  | "profilePhoto"
  | "mandatory"
  | "experience"
  | "assessment"
  | "introVideo"
  // Employer
  | "companyProfile"
  | "uploadLogo"
  | "companyRegistration"
  | "postFirstAd";

type PayloadItem = {
  key: ItemKey;
  completed: boolean;
};

type Payload = {
  role: Role;
  items: PayloadItem[];
  completed: number;
  total: number;
  score: number;
};

type Props = {
  /** Role of the current user. Widget does nothing if role doesn't match its fetched payload. */
  role: Role;
  /** Paths on which the widget should hide (e.g. profile pages that render an inline version). */
  hideOnPaths?: string[];
};

const CANDIDATE_LABEL_KEYS: Record<string, string> = {
  profilePhoto: "checklistProfilePhoto",
  mandatory: "checklistMandatory",
  experience: "checklistExperience",
  assessment: "checklistAssessment",
  introVideo: "checklistIntroVideo",
};

const EMPLOYER_LABEL_KEYS: Record<string, string> = {
  companyProfile: "checklistCompanyProfile",
  uploadLogo: "checklistUploadLogo",
  companyRegistration: "checklistCompanyRegistration",
  postFirstAd: "checklistPostFirstAd",
};

// Each item maps to the exact place where the user completes it: a profile
// page URL plus an in-page hash matching an `id="profile-…"` anchor. The
// destination page scrolls to the anchor, flashes it and focuses its main
// control (see ./profile-nav.ts). `?guide=required` opens the candidate
// profile's "missing required fields" guide, which jumps to the first
// missing mandatory field instead of the section top.
const CANDIDATE_ITEM_HREFS: Record<string, string> = {
  profilePhoto: "/dashboard/candidate/profile#profile-photo",
  mandatory: "/dashboard/candidate/profile?guide=required",
  experience: "/dashboard/candidate/profile#profile-experience",
  assessment: "/dashboard/candidate/assessment",
  introVideo: "/dashboard/candidate/profile#profile-intro-video",
};

const EMPLOYER_ITEM_HREFS: Record<string, string> = {
  companyProfile: "/dashboard/employer/profile#profile-company",
  uploadLogo: "/dashboard/employer/profile#profile-logo",
  companyRegistration: "/dashboard/employer/profile#profile-registration",
  postFirstAd: "/dashboard/employer?createJob=1",
};

// Persistence: remember the user's collapse choice across sessions, but
// only honour it while the checklist items themselves haven't progressed.
// When the signature (= which items are completed) changes, we treat that
// as new progress and re-pop the widget so the user sees their advance.
const STORAGE_PREFIX = "clever-profile-checklist";
const PATH_REFRESH_MIN_INTERVAL_MS = 60_000;
type StoredState = { signature: string; collapsed: boolean };

function storageKey(role: Role): string {
  return `${STORAGE_PREFIX}:${role}`;
}

function readStored(role: Role): StoredState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(role));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    if (typeof parsed?.signature !== "string" || typeof parsed?.collapsed !== "boolean") {
      return null;
    }
    return parsed as StoredState;
  } catch {
    return null;
  }
}

function writeStored(role: Role, state: StoredState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(role), JSON.stringify(state));
  } catch {
    /* localStorage unavailable (private mode / quota) — ignore */
  }
}

function computeChecklistSignature(items: PayloadItem[]): string {
  return items.map((i) => `${i.key}:${i.completed ? 1 : 0}`).join("|");
}

export default function ProfileChecklistWidget({ role, hideOnPaths = [] }: Props) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const tCandidate = useTranslations("candidateProfile");
  const tEmployer = useTranslations("employerProfile");

  const labelKeys = role === "CANDIDATE" ? CANDIDATE_LABEL_KEYS : EMPLOYER_LABEL_KEYS;
  const itemHrefs = role === "CANDIDATE" ? CANDIDATE_ITEM_HREFS : EMPLOYER_ITEM_HREFS;
  const t = role === "CANDIDATE" ? tCandidate : tEmployer;

  const [payload, setPayload] = useState<Payload | null>(null);
  // Persist the collapsed state in localStorage keyed by a signature of the
  // checklist items. Two consequences:
  //   - User who dismissed the widget stays dismissed across navigations and
  //     reloads (testers complained about it popping up repeatedly).
  //   - When the user actually completes (or un-completes) an item, the
  //     signature changes and we auto-expand so they see the progress.
  const [expanded, setExpanded] = useState(true);
  const lastSignatureRef = useRef<string | null>(null);
  // When the last load was started (ms epoch); 0 = never.
  const lastLoadAtRef = useRef(0);

  const load = useCallback(async () => {
    lastLoadAtRef.current = Date.now();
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
    // The shell persists across navigations, so completion status is also
    // refreshed on path changes — but at most once a minute: writes that
    // change it announce themselves via the events below, so refetching on
    // every navigation only added a request to each screen switch.
    if (lastLoadAtRef.current !== 0 && Date.now() - lastLoadAtRef.current < PATH_REFRESH_MIN_INTERVAL_MS) {
      return;
    }
    void load();
  }, [load, pathname]);

  // Refetch right away when profile/onboarding/assessment writes or
  // billing / job-publish changes happen elsewhere.
  useEffect(() => {
    const handler = () => {
      void load();
    };
    window.addEventListener("clever-profile-updated", handler);
    window.addEventListener("clever-billing-updated", handler);
    return () => {
      window.removeEventListener("clever-profile-updated", handler);
      window.removeEventListener("clever-billing-updated", handler);
    };
  }, [load]);

  // Decide whether the widget should open or stay collapsed:
  // - First time we see a payload: consult localStorage. If the stored
  //   signature matches the current checklist signature and the user chose
  //   to collapse, start collapsed.
  // - Subsequent payloads: if the signature changed, the user just made
  //   progress — auto-expand so they notice, and refresh storage.
  useEffect(() => {
    if (!payload) return;
    const signature = computeChecklistSignature(payload.items);
    const previous = lastSignatureRef.current;

    if (previous === null) {
      lastSignatureRef.current = signature;
      const stored = readStored(role);
      if (stored && stored.signature === signature && stored.collapsed) {
        setExpanded(false);
      }
      return;
    }

    if (previous !== signature) {
      lastSignatureRef.current = signature;
      setExpanded(true);
      writeStored(role, { signature, collapsed: false });
    }
  }, [payload, role]);

  // Hide on explicit paths (e.g. profile page renders its own inline widget).
  const shouldHide = hideOnPaths.some((prefix) => pathname.startsWith(prefix));
  if (shouldHide) return null;

  if (!payload) return null;

  const score = Math.max(0, Math.min(100, payload.score ?? 0));
  // Hide only when the score is maxed out — a candidate can have every
  // checklist item ticked and still be at ~55/100 because the score also
  // weighs photo, extra history entries, about/achievements, etc. We want
  // the widget to keep nudging them until they truly can't improve more.
  if (score >= 100) return null;

  const remaining = payload.total - payload.completed;

  const handleItemClick = (key: ItemKey, completed: boolean) => {
    // A finished mandatory step has nothing left to guide — just show the
    // section instead of opening the required-fields guide.
    const href =
      key === "mandatory" && completed
        ? "/dashboard/candidate/profile#profile-mandatory"
        : itemHrefs[key];
    if (!href) return;
    // Already on the destination page — just scroll there.
    const hash = samePageHash(href, pathname);
    if (hash && scrollToProfileTarget(hash, { focus: true })) return;
    router.push(href);
  };

  const handleCollapse = () => {
    setExpanded(false);
    if (payload) {
      writeStored(role, {
        signature: computeChecklistSignature(payload.items),
        collapsed: true,
      });
    }
  };

  const handleExpand = () => {
    setExpanded(true);
    if (payload) {
      writeStored(role, {
        signature: computeChecklistSignature(payload.items),
        collapsed: false,
      });
    }
  };

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-4 z-40 h-14 w-14 overflow-visible sm:bottom-6 sm:left-10"
      aria-live="polite"
    >
      <div
        className={`absolute bottom-0 left-0 w-[296px] max-w-[calc(100vw-3rem)] origin-bottom-left overflow-hidden rounded-2xl border border-slate-300/80 bg-slate-50 p-4 max-sm:p-3 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          expanded
            ? "pointer-events-auto z-20 translate-y-0 scale-100 opacity-100"
            : "pointer-events-none z-0 translate-y-2 scale-[0.94] opacity-0"
        }`}
        role="region"
        aria-label={t("checklistTitle")}
        aria-hidden={!expanded}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 flex-1 text-[15px] font-semibold leading-tight text-slate-900 max-sm:text-[17px]">
            {t("checklistTitle")}
          </p>
          <button
            type="button"
            onClick={handleCollapse}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
            aria-label="Collapse"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>

        {/* Mobile: text is ~2px larger, paddings/gaps tighter so the panel
            keeps roughly the same footprint. Desktop is unchanged. */}
        <div className="mt-3 flex flex-col items-center gap-0.5 max-sm:mt-2">
          <ProfileScoreRing
            score={score}
            size={72}
            strokeWidth={7}
            label={t("profileScoreLabel")}
            mobileTextBoostPx={2}
          />
          <p className="text-[11px] font-medium text-slate-500 max-sm:text-[13px]">{t("profileScoreLabel")}</p>
        </div>

        <div className="mt-3 space-y-1.5 max-sm:mt-2 max-sm:space-y-1">
          {payload.items.map((item, index) => {
            const labelKey = labelKeys[item.key];
            const label = labelKey ? t(labelKey) : item.key;
            const clickable = Boolean(itemHrefs[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleItemClick(item.key, item.completed)}
                disabled={!clickable}
                className={`group flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-right transition-colors max-sm:px-2 max-sm:py-1 ${
                  item.completed
                    ? "border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80"
                    : "border-slate-200 bg-slate-50/90 hover:border-[#2146f5]/40 hover:bg-white"
                } ${clickable ? "cursor-pointer" : "cursor-default"} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40`}
              >
                <p
                  className={`min-w-0 text-[13px] max-sm:text-[15px] ${
                    item.completed ? "font-semibold text-slate-900" : "text-slate-600 group-hover:text-slate-900"
                  }`}
                >
                  {index + 1}. {label}
                </p>
                <span className="flex shrink-0 items-center gap-1">
                  {item.completed ? (
                    <TickCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <Status className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[#2146f5]" />
                  )}
                  {clickable ? (
                    <ArrowLeft2
                      className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-[#2146f5]"
                      aria-hidden
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={handleExpand}
        className={`absolute bottom-0 left-0 flex h-14 w-14 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer ${
          expanded
            ? "pointer-events-none z-0 scale-90 opacity-0"
            : "pointer-events-auto z-20 scale-100 opacity-100"
        }`}
        aria-label={t("checklistTitle")}
      >
        <TaskSquare className="h-6 w-6" aria-hidden />
        {remaining > 0 ? (
          <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1 text-[10px] font-bold leading-none text-white">
            {remaining}
          </span>
        ) : null}
      </button>
    </div>
  );
}
