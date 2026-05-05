"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Add, Briefcase, DocumentUpload, Edit2, More, Profile2User, Refresh2, Status, Trash, Wallet } from "@/lib/iconsax";
import { Rocket } from "lucide-react";

import { LANGUAGE_OPTIONS } from "@/lib/matching-criteria";
import { type EmployerPosting, type EmployerPostingStatus } from "./ads-types";

function getExpirationDate(posting: EmployerPosting): string | null {
  if (posting.expiresAt) {
    return posting.expiresAt;
  }
  const publishedAt = posting.publishedAt || posting.createdAt;
  const adDurationWeeks = posting.adDuration;
  if (publishedAt && adDurationWeeks != null && adDurationWeeks > 0) {
    const base = new Date(publishedAt);
    const expires = new Date(base.getTime() + adDurationWeeks * 7 * 24 * 60 * 60 * 1000);
    return expires.toISOString();
  }
  return null;
}

function getDaysUntil(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const target = new Date(isoDate).getTime();
  if (Number.isNaN(target)) return null;
  const diffMs = target - Date.now();
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

type EmployerAdsGridProps = {
  postings: EmployerPosting[];
  loading?: boolean;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onPublish: (id: string) => void;
  onRenew: (id: string) => void;
  onClose: (id: string) => void;
  onViewCandidates?: (jobId: string, jobTitle: string) => void;
  onViewPosting?: (jobId: string) => void;
  onCreate?: () => void;
  // onOpenPurchase: () => void; // Commented out - purchase feature skipped
};

type JobCardHandlers = Pick<
  EmployerAdsGridProps,
  "onDelete" | "onEdit" | "onPublish" | "onRenew" | "onClose" | "onViewCandidates" | "onViewPosting"
// | "onOpenPurchase" // Commented out - purchase feature skipped
>;

const statusClassName: Record<EmployerPostingStatus, string> = {
  draft: "bg-[#EEF1FF] text-[#4B62D6]",
  pending_payment: "bg-[#FFF4DE] text-[#A26A0A]",
  live: "bg-[#E8F7F5] text-[#12B29C]",
  closed: "bg-[#EEF1FF] text-[#4B62D6]",
  expired: "bg-[#FCE9E7] text-[#F06C63]",
};

function formatDate(value: string | null, locale: string): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  const intlLocale = locale === "he" ? "he-IL" : "en-GB";
  return new Intl.DateTimeFormat(intlLocale).format(date);
}

function parseLanguages(languages: string | null): string[] {
  if (!languages) return [];
  try {
    const parsed = JSON.parse(languages);
    return Array.isArray(parsed) ? parsed : [languages];
  } catch {
    return languages.split(",").map((lang) => lang.trim()).filter(Boolean);
  }
}

function getLanguageLabel(value: string): string {
  const option = LANGUAGE_OPTIONS.find((opt) => opt.value === value.toLowerCase());
  return option?.label ?? value;
}

function formatSalary(amount: number | null, locale: string): string {
  if (amount == null) return "-";
  const intlLocale = locale === "he" ? "he-IL" : "en-GB";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(Math.round(amount));
}

function JobCardSkeleton() {
  return (
    <div
      dir="rtl"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)]"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 space-y-3">
          <div className="h-4 w-3/4 rounded bg-slate-200 animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-slate-200 animate-pulse" />
          <div className="flex gap-2">
            <div className="h-6 w-20 rounded-full bg-slate-200 animate-pulse" />
            <div className="h-6 w-16 rounded-full bg-slate-200 animate-pulse" />
          </div>
        </div>
        <div className="h-8 w-8 rounded-full bg-slate-200 animate-pulse" />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-slate-200 animate-pulse" />
        <div className="h-3 w-5/6 rounded bg-slate-200 animate-pulse" />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="h-6 w-24 rounded-full bg-slate-200 animate-pulse" />
        <div className="flex gap-2">
          <div className="h-8 w-8 rounded-full bg-slate-200 animate-pulse" />
          <div className="h-8 w-8 rounded-full bg-slate-200 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function JobCard({ posting, handlers }: { posting: EmployerPosting; handlers: JobCardHandlers }) {
  const t = useTranslations("employerAds");
  const locale = useLocale();
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [actionsMenuShouldRender, setActionsMenuShouldRender] = useState(false);
  const [actionsMenuVisible, setActionsMenuVisible] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  const statusCopy = useMemo(
    () =>
      ({
        draft: { label: t("postingStatus.draft.label"), hint: t("postingStatus.draft.hint") },
        pending_payment: {
          label: t("postingStatus.pending_payment.label"),
          hint: t("postingStatus.pending_payment.hint"),
        },
        live: { label: t("postingStatus.live.label"), hint: t("postingStatus.live.hint") },
        closed: { label: t("postingStatus.closed.label"), hint: t("postingStatus.closed.hint") },
        expired: { label: t("postingStatus.expired.label"), hint: t("postingStatus.expired.hint") },
      }) satisfies Record<
        EmployerPostingStatus,
        { label: string; hint: string }
      >,
    [t],
  );
  const { label: statusLabel, hint: statusHint } = statusCopy[posting.status];

  useEffect(() => {
    if (actionsMenuOpen) {
      setActionsMenuShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setActionsMenuVisible(true));
      });
    } else {
      setActionsMenuVisible(false);
      const timer = window.setTimeout(() => setActionsMenuShouldRender(false), 200);
      return () => window.clearTimeout(timer);
    }
  }, [actionsMenuOpen]);

  useEffect(() => {
    if (!actionsMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const el = actionsMenuRef.current;
      if (el && !el.contains(e.target as Node)) {
        setActionsMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [actionsMenuOpen]);

  const uiClass = statusClassName[posting.status];
  const criteriaValid = posting.completenessScore >= 10;
  const languages = parseLanguages(posting.languagesRequired ?? posting.languages);
  const description = posting.description
    ? posting.description.length > 120
      ? `${posting.description.substring(0, 120)}...`
      : posting.description
    : null;

  const openPostingView = () => {
    handlers.onViewPosting?.(posting.id);
  };

  return (
    <div
      dir="rtl"
      className={`relative flex h-full cursor-pointer flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_24px_48px_rgba(15,23,42,0.12)] ${actionsMenuShouldRender ? "z-30" : ""}`}
      onClick={openPostingView}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openPostingView();
        }
      }}
      aria-label={t("openPostingAria", { title: posting.title })}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-1">
          <div ref={actionsMenuRef} className="relative flex-shrink-0">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setActionsMenuOpen((open) => !open);
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer"
              aria-expanded={actionsMenuOpen}
              aria-haspopup="menu"
              aria-label={t("jobActions")}
            >
              <More
                className={`h-5 w-5 transition-transform duration-200 ${actionsMenuOpen ? "rotate-90" : ""}`}
              />
            </button>
            {actionsMenuShouldRender ? (
              <div
                className={`absolute right-0 top-full z-40 mt-1 w-40 origin-top-right overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-[0_10px_40px_rgba(15,23,42,0.15)] transition-all duration-200 ease-out ${actionsMenuVisible ? "translate-y-0 scale-100 opacity-100" : "-translate-y-1 scale-95 opacity-0"}`}
                role="menu"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={(event) => {
                    event.stopPropagation();
                    handlers.onEdit(posting.id);
                    setActionsMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  <Edit2 className="h-4 w-4 shrink-0 text-slate-500" />
                  {t("edit")}
                </button>
                {posting.status === "draft" ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={(event) => {
                      event.stopPropagation();
                      handlers.onPublish(posting.id);
                      setActionsMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2.5 text-left text-sm font-semibold text-[#2146f5] transition-colors hover:bg-blue-50 cursor-pointer"
                  >
                    <Rocket className="h-4 w-4 shrink-0" />
                    {t("publish")}
                  </button>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  onClick={(event) => {
                    event.stopPropagation();
                    handlers.onDelete(posting.id);
                    setActionsMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2.5 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 cursor-pointer"
                >
                  <Trash className="h-4 w-4 shrink-0" />
                  {t("delete")}
                </button>
              </div>
            ) : null}
          </div>
          {posting.iconUrl ? (
            <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-slate-200 flex-shrink-0">
              <img
                src={posting.iconUrl}
                alt={posting.title}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Crect fill='%23e9d5ff' width='48' height='48'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='10'%3ELogo%3C/text%3E%3C/svg%3E";
                }}
              />
            </div>
          ) : (
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-100 to-purple-200 border-2 border-purple-200 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-medium text-purple-300">
                {posting.title.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div
            className={`h-2 w-2 rounded-full flex-shrink-0 ${posting.status === "live"
              ? "bg-teal-500"
              : posting.status === "draft"
                ? "bg-slate-400"
                : posting.status === "pending_payment"
                  ? "bg-yellow-500"
                  : posting.status === "expired"
                    ? "bg-red-500"
                    : "bg-slate-300"
              }`}
          />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-600">
              {t("publicationDate")}{" "}
              {formatDate(posting.publishedAt || posting.createdAt, locale)}
            </span>
            {posting.adDuration != null ? (
              <span className="text-xs text-slate-500">
                {t("adDurationWeeks")} {posting.adDuration}
              </span>
            ) : null}
            {(() => {
              const daysLeft = getDaysUntil(getExpirationDate(posting));
              let label: string;
              if (daysLeft === null) {
                label = t("expiresInUnknown");
              } else if (daysLeft <= 0) {
                label = t("expiresInExpired");
              } else if (daysLeft < 7) {
                label = t("expiresInDays", { days: daysLeft });
              } else {
                const weeks = Math.floor(daysLeft / 7);
                const days = daysLeft % 7;
                label = t("expiresInWeeks", { weeks, days });
              }
              return (
                <span className="text-xs text-slate-500">
                  {t("expiresInLabel")} {label}
                </span>
              );
            })()}
          </div>
        </div>
      </div>

      {(posting.anonymous || (posting.region && posting.region !== "-")) && (
        <p className="text-xs text-slate-500 mb-2">
          {posting.anonymous ? t("anonymousEmployer") : posting.region}
        </p>
      )}

      {/* Job title */}
      <h3 className="text-base font-semibold text-slate-900 mb-3">{posting.title}</h3>

      {/* Job description */}
      <p className="text-sm text-slate-600 mb-4 min-h-[3.75rem] line-clamp-3">{description}</p>

      {/* Divider */}
      <div className="border-t border-slate-200 my-4" />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4">
        <div className="flex items-center gap-1.5">
          <DocumentUpload className="h-4 w-4 text-slate-500 shrink-0" />
          <div>
            <p className="text-xs text-slate-500">{t("averageSalary")}</p>
            <p className="text-sm font-semibold text-slate-900">
              {posting.averageTotalCompensation != null
                ? formatSalary(posting.averageTotalCompensation, locale)
                : "—"}
              {posting.averageTotalCompensation != null && posting.hideAverageTotalCompensation ? (
                <span className="ms-1 text-xs font-normal text-slate-400">
                  ({t("salaryHidden")})
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Wallet className="h-4 w-4 text-slate-500 shrink-0" />
          <div>
            <p className="text-xs text-slate-500">{t("baseSalary")}</p>
            <p className="text-sm font-semibold text-slate-900">
              {posting.baseSalary != null ? formatSalary(posting.baseSalary, locale) : "—"}
              {posting.baseSalary != null && posting.hideBaseSalary ? (
                <span className="ms-1 text-xs font-normal text-slate-400">
                  ({t("salaryHidden")})
                </span>
              ) : null}
            </p>
          </div>
        </div>
      </div>

      {/* Languages/Skills tags */}
      {languages.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-4">
          {languages.slice(0, 3).map((lang, index) => (
            <span
              key={index}
              className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700"
            >
              {getLanguageLabel(lang)}
            </span>
          ))}
          {languages.length > 3 && (
            <span className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
              +{languages.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Status and criteria badges */}
      <div className="flex items-center gap-2 flex-wrap mb-4">
        <div className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          <Status
            className={`h-2.5 w-2.5 fill-current ${criteriaValid ? "text-[#12B29C]" : "text-[#F06C63]"
              }`}
          />
          {posting.completenessScore}/10
        </div>
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${uiClass}`}>
          {statusLabel}
        </span>
        <span className="rounded-full bg-[#EEF3FF] px-3 py-1 text-xs font-semibold text-[#4B62D6]">
          {posting.applicants}{" "}
          {posting.applicants === 1 ? t("applicantOne") : t("applicantsCount")}
        </span>
      </div>

      {(posting.status !== "draft" && posting.status !== "pending_payment") && (
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            {posting.status === "expired" ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handlers.onRenew(posting.id);
                }}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Refresh2 className="h-3.5 w-3.5" />
                {t("renew")}
              </button>
            ) : posting.status === "closed" ? (
              <span className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-400">
                {t("closedBadge")}
              </span>
            ) : null}
            <div className="flex-1" />
          </div>
          <p className="mt-2 text-[11px] text-slate-400">{statusHint}</p>
        </div>
      )}
      {(posting.status === "draft" || posting.status === "pending_payment") && (
        <div className="pt-2 border-t border-slate-100">
          <p className="text-[11px] text-slate-400">{statusHint}</p>
        </div>
      )}

      {handlers.onViewCandidates ? (
        <div className="mt-auto w-full pt-4">
          {posting.status === "draft" ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handlers.onPublish(posting.id);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1b39c7] cursor-pointer"
            >
              <Rocket className="h-4 w-4 shrink-0" />
              {t("publish")}
            </button>
          ) : posting.status === "pending_payment" ? (
            <button
              type="button"
              disabled
              title={t("viewCandidatesDisabledHint")}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-400 cursor-not-allowed"
            >
              <Profile2User className="h-4 w-4 shrink-0" />
              {t("viewCandidates")}
            </button>
          ) : (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handlers.onViewCandidates?.(posting.id, posting.title);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 cursor-pointer"
            >
              <Profile2User className="h-4 w-4 shrink-0" />
              {t("viewCandidates")}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function EmployerAdsGrid({
  postings,
  loading = false,
  onDelete,
  onEdit,
  onPublish,
  onRenew,
  onClose,
  onViewCandidates,
  onViewPosting,
  onCreate,
  // onOpenPurchase, // Commented out - purchase feature skipped
}: EmployerAdsGridProps) {
  const t = useTranslations("employerAds");

  if (loading) {
    return (
      <section className="px-4 py-6 sm:px-6" dir="rtl">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <JobCardSkeleton key={index} />
          ))}
        </div>
      </section>
    );
  }

  if (postings.length === 0) {
    return (
      <section className="px-4 py-6 sm:px-6" dir="rtl">
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF1FF] text-[#2146f5]">
            <Briefcase className="h-7 w-7" aria-hidden />
          </div>
          <p className="text-lg font-semibold text-slate-900">{t("emptyTitle")}</p>
          <p className="mt-2 text-sm text-slate-600">{t("emptySubtitle")}</p>
          {onCreate ? (
            <button
              type="button"
              onClick={onCreate}
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[#2146f5] px-6 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
            >
              <Add className="h-4 w-4" aria-hidden />
              {t("emptyCreateCta")}
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 py-6 sm:px-6" dir="rtl">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {postings.map((posting) => (
          <JobCard
            key={posting.id}
            posting={posting}
            handlers={{ onDelete, onEdit, onPublish, onRenew, onClose, onViewCandidates, onViewPosting }}
          />
        ))}
      </div>
    </section>
  );
}
