"use client";

import type { KeyboardEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Building, DocumentText, Lock, Star, TickCircle, Wallet } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";
import { translateCriterionValue } from "@/lib/matching-criteria-labels";
import { PROFILE_REQUIRED_GUIDE_HREF } from "@/app/dashboard/components/profile-nav";

export type RecommendedJob = {
  id: string;
  company: string;
  title: string;
  iconUrl: string | null;
  anonymousEmployer?: boolean;
  description: string | null;
  location: string;
  agentType: string;
  employment: string;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  languagesRequired: string | null;
  match: number;
  postedAt: string | null;
  expiresAt: string | null;
  adDuration: number | null;
  applied: boolean;
  favorited?: boolean;
  notRelevant?: boolean;
};

type CandidateJobsGridProps = {
  jobs: RecommendedJob[];
  loading?: boolean;
  showProfileCompletionPrompt?: boolean;
  variant?: "recommended" | "free";
  /**
   * Incomplete-profile preview: cards are rendered locked (no match %,
   * no details, no apply, no favorite) under an explanatory notice.
   */
  preview?: boolean;
  onApply: (id: string) => void;
  onReport: (id: string) => void;
  onFavorite: (id: string) => void;
  onViewDetails: (id: string) => void;
  applyingJobId: string | null;
  reportingJobId: string | null;
  favoritingJobId: string | null;
};

function formatPostedAt(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  const formatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return formatter.format(date);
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

function formatSalary(amount: number | null, locale: string): string {
  if (amount == null) return "-";
  const intlLocale = locale === "he" ? "he-IL" : "en-GB";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function MatchProgressBar({ match }: { match: number }) {
  const t = useTranslations("candidateJobsGrid");
  const matchPercent = Math.max(0, Math.min(100, match));
  const circlePosition = matchPercent;

  let borderColor = "#02A391";
  if (matchPercent <= 33.33) {
    borderColor = "#FF98BD";
  } else if (matchPercent <= 66.66) {
    borderColor = "#FFB561";
  }

  return (
    <div className="mt-2 pt-2 border-t border-slate-200 sm:mt-4 sm:pt-4">
      <div className="relative h-2 w-full overflow-visible">
        <div
          className="absolute left-0 top-0 h-full bg-[#FF98BD] rounded-full"
          style={{ width: "calc(33.33% - 2px)" }}
        />
        <div
          className="absolute left-0 top-0 h-full bg-[#FFB561] rounded-full"
          style={{
            left: "calc(33.33% + 2px)",
            width: "calc(33.33% - 4px)"
          }}
        />
        <div
          className="absolute left-0 top-0 h-full bg-[#02A391] rounded-full"
          style={{
            left: "calc(66.66% + 2px)",
            width: "calc(33.34% - 2px)"
          }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-2 shadow-md transition-all duration-300 z-10"
          style={{
            left: `calc(${circlePosition}% - 10px)`,
            borderColor: borderColor
          }}
        />
      </div>
      <div className="mt-2 w-full text-right">
        <span className="text-sm font-semibold text-slate-900">
          {t("matchPercent", { n: matchPercent })}
        </span>
      </div>
    </div>
  );
}

function JobCardSkeleton() {
  return (
    <div
      dir="rtl"
      className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)]"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="space-y-2">
          <div className="h-3 w-36 rounded bg-slate-200 animate-pulse" />
        </div>
        <div className="flex items-center gap-1">
          <div className="h-12 w-12 rounded-full bg-slate-200 animate-pulse" />
          <div className="flex items-center gap-0.5">
            <div className="h-9 w-9 rounded-lg bg-slate-200 animate-pulse" />
            <div className="h-9 w-9 rounded-lg bg-slate-200 animate-pulse" />
          </div>
        </div>
      </div>
      <div className="h-3 w-24 rounded bg-slate-200 animate-pulse mb-2" />
      <div className="h-5 w-4/5 rounded bg-slate-200 animate-pulse mb-3" />
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-slate-200 animate-pulse" />
        <div className="h-3 w-5/6 rounded bg-slate-200 animate-pulse" />
      </div>
      <div className="border-t border-slate-200 my-4" />
      <div className="flex gap-4 mb-4">
        <div className="h-12 w-28 rounded bg-slate-200 animate-pulse" />
        <div className="h-12 w-28 rounded bg-slate-200 animate-pulse" />
      </div>
      <div className="mt-4 pt-4 border-t border-slate-200">
        <div className="h-2 w-full rounded-full bg-slate-200 animate-pulse" />
        <div className="mt-2 h-4 w-16 rounded bg-slate-200 animate-pulse ml-auto" />
      </div>
      <div className="mt-auto w-full pt-4">
        <div className="h-11 w-full rounded-xl bg-slate-200 animate-pulse" />
      </div>
    </div>
  );
}

function JobCard({
  job,
  showMatch,
  locked = false,
  onApply,
  onReport,
  onFavorite,
  onViewDetails,
  applyingJobId,
  reportingJobId,
  favoritingJobId,
}: {
  job: RecommendedJob;
  showMatch: boolean;
  locked?: boolean;
  onApply: (id: string) => void;
  onReport: (id: string) => void;
  onFavorite: (id: string) => void;
  onViewDetails: (id: string) => void;
  applyingJobId: string | null;
  reportingJobId: string | null;
  favoritingJobId: string | null;
}) {
  const t = useTranslations("candidateJobsGrid");
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();
  const languages = parseLanguages(job.languagesRequired);
  const descriptionPreview = job.description
    ? job.description.length > 100
      ? `${job.description.substring(0, 100)}...`
      : job.description
    : null;

  const isApplying = applyingJobId === job.id;
  const hideEmployer = Boolean(job.anonymousEmployer);

  const openDetails = () => onViewDetails(job.id);

  // Locked preview cards are inert: no click/keyboard handlers, no hover
  // lift, slightly muted, with a lock hint where the apply button would be.
  const interactiveProps = locked
    ? {
      "aria-label": t("previewCardAria", { title: job.title }),
    }
    : {
      role: "button" as const,
      tabIndex: 0,
      "aria-label": t("openJobCardAria", { title: job.title }),
      onClick: openDetails,
      onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDetails();
        }
      },
    };

  return (
    <div
      dir="rtl"
      {...interactiveProps}
      className={`relative flex h-full min-w-0 flex-col rounded-2xl border p-4 shadow-[0_18px_40px_rgba(15,23,42,0.05)] sm:p-5 ${
        locked
          ? "cursor-default select-none border-slate-200 bg-slate-50/60 opacity-90"
          : "cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_24px_48px_rgba(15,23,42,0.12)]"
      } ${
        locked
          ? ""
          : job.notRelevant
          ? "border-amber-200 bg-amber-50/40 opacity-80 hover:border-amber-300"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      {job.notRelevant ? (
        <span className="absolute right-3 top-3 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
          {t("notRelevantBadge")}
        </span>
      ) : null}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-1 flex-shrink-0">
          {!hideEmployer && job.iconUrl ? (
            <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-slate-200 flex-shrink-0">
              <img
                src={job.iconUrl}
                alt={job.company}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Crect fill='%23e9d5ff' width='48' height='48'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='10'%3ELogo%3C/text%3E%3C/svg%3E";
                }}
              />
            </div>
          ) : !hideEmployer ? (
            <div
              className="h-12 w-12 rounded-full bg-gradient-to-br from-[#EEF1FF] to-[#dfe5ff] border-2 border-[#dfe5ff] flex items-center justify-center flex-shrink-0 text-[#4f68ff]"
              role="img"
              aria-label={job.company || undefined}
            >
              <Building className="h-5 w-5" aria-hidden />
            </div>
          ) : (
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-slate-200 bg-slate-100 text-slate-400"
              aria-label={t("anonymous")}
              role="img"
            >
              <Building className="h-5 w-5" aria-hidden />
            </div>
          )}
          {locked ? null : (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onFavorite(job.id);
            }}
            disabled={favoritingJobId === job.id}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={job.favorited ? t("favoriteRemoveTitle") : t("favoriteAddTitle")}
            aria-label={job.favorited ? t("favoriteRemoveAria") : t("favoriteAddAria")}
          >
            {favoritingJobId === job.id ? (
              <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
            ) : (
              <Star
                className={`h-4 w-4 ${job.favorited ? "fill-[#F5B942] text-[#F5B942]" : "text-slate-500"}`}
              />
            )}
          </button>
          )}
        </div>
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-2 w-2 rounded-full bg-teal-500 flex-shrink-0" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs text-slate-600">
              {t("publicationDate")} {formatPostedAt(job.postedAt)}
            </span>
          </div>
        </div>
      </div>

      <p className="mb-2 text-xs text-slate-500">
        {hideEmployer ? t("anonymous") : job.company || "-"}
      </p>

      <h3
        className="mb-3 min-w-0 truncate text-base font-semibold text-slate-900"
        title={job.title}
      >
        {job.title}
      </h3>

      {descriptionPreview ? (
        <p className="mb-2 text-sm text-slate-600 line-clamp-3 sm:mb-4 sm:min-h-[3.75rem]">{descriptionPreview}</p>
      ) : null}

      <div className="border-t border-slate-200 my-2 sm:my-4" />

      {/* Salary + languages share a row so the language chip wraps next
          to the salary blocks instead of taking a whole line of its own —
          matches the employer card layout for consistency. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-2 sm:mb-4">
        <div className="flex items-center gap-1.5">
          <Wallet className="h-4 w-4 text-slate-500 shrink-0" />
          <div>
            <p className="text-xs text-slate-500">{t("averageSalary")}</p>
            <p className="text-sm font-semibold text-slate-900">
              {job.averageTotalCompensation != null
                ? formatSalary(job.averageTotalCompensation, locale)
                : t("salaryConfidential")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Wallet className="h-4 w-4 text-slate-500 shrink-0" />
          <div>
            <p className="text-xs text-slate-500">{t("baseSalary")}</p>
            <p className="text-sm font-semibold text-slate-900">
              {job.baseSalary != null
                ? formatSalary(job.baseSalary, locale)
                : t("salaryConfidential")}
            </p>
          </div>
        </div>
        {languages.length > 0 ? (
          <div className="flex items-center gap-2 flex-wrap">
            {languages.slice(0, 3).map((lang, index) => (
              <span
                key={index}
                className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700"
              >
                {translateCriterionValue(tm, "language", lang)}
              </span>
            ))}
            {languages.length > 3 ? (
              <span className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                +{languages.length - 3}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {showMatch && !locked ? <MatchProgressBar match={job.match} /> : null}

      {locked ? (
        <div className="mt-auto w-full pt-4">
          <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-2.5 text-xs font-medium text-slate-500">
            <Lock className="h-4 w-4 shrink-0" aria-hidden />
            {t("previewLockedHint")}
          </div>
        </div>
      ) : (
      <div className="mt-auto w-full pt-4">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onApply(job.id);
          }}
          disabled={job.applied || isApplying}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${job.applied
            ? "border-green-200 bg-green-50 text-green-800 cursor-default"
            : isApplying
              ? "border-slate-300 bg-white text-slate-600 cursor-wait"
              : "border-[#2146f5]/40 bg-white text-[#2146f5] hover:border-[#2146f5] hover:bg-blue-50/80 cursor-pointer"
            }`}
          aria-label={job.applied ? t("applySubmittedAria") : t("applyAria")}
        >
          {isApplying ? (
            <>
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              {t("applying")}
            </>
          ) : job.applied ? (
            <>
              <TickCircle className="h-4 w-4 shrink-0" />
              {t("applicationSubmitted")}
            </>
          ) : (
            <>
              <DocumentText className="h-4 w-4 shrink-0" />
              {t("applyJob")}
            </>
          )}
        </button>
      </div>
      )}
    </div>
  );
}

export default function CandidateJobsGrid({
  jobs,
  loading = false,
  showProfileCompletionPrompt = false,
  variant = "recommended",
  preview = false,
  onApply,
  onReport,
  onFavorite,
  onViewDetails,
  applyingJobId,
  reportingJobId,
  favoritingJobId,
}: CandidateJobsGridProps) {
  const t = useTranslations("candidateJobsGrid");
  const isFree = variant === "free";
  const title = isFree ? t("titleFree") : t("titleRecommended");
  const subtitle = isFree ? t("subtitleFree") : t("subtitleRecommended");
  const isPreview = preview && !isFree;
  const emptyTitle = isFree
    ? t("emptyFreeTitle")
    : isPreview
      ? t("emptyPreviewTitle")
      : t("emptyRecommendedTitle");
  const emptySubtitle = isFree
    ? t("emptyFreeSubtitle")
    : isPreview
      ? t("emptyPreviewSubtitle")
      : t("emptyRecommendedSubtitle");
  const showMatchBar = variant === "recommended" && !isPreview;

  if (loading) {
    return (
      <section className="flex flex-col h-full overflow-hidden bg-transparent sm:rounded-xl sm:border sm:border-slate-200 sm:bg-white">
        <div className="flex-shrink-0 px-0 py-3 sm:border-b sm:border-slate-200 sm:px-5 sm:py-4">
          {showProfileCompletionPrompt ? (
            <ProfileCompletionPrompt t={t} />
          ) : null}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{title}</h2>
            {isPreview ? null : <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-0 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" dir="rtl">
            {Array.from({ length: 8 }).map((_, index) => (
              <JobCardSkeleton key={index} />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (jobs.length === 0) {
    return (
      <section className="flex flex-col h-full overflow-hidden bg-transparent sm:rounded-xl sm:border sm:border-slate-200 sm:bg-white">
        <div className="flex-shrink-0 px-0 py-3 sm:border-b sm:border-slate-200 sm:px-5 sm:py-4">
          {showProfileCompletionPrompt ? (
            <ProfileCompletionPrompt t={t} />
          ) : null}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{title}</h2>
            {isPreview ? null : <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 text-center sm:p-12">
          <p className="text-lg font-semibold text-slate-900">{emptyTitle}</p>
          <p className="mt-2 text-sm text-slate-600">{emptySubtitle}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col h-full overflow-hidden bg-transparent sm:rounded-xl sm:border sm:border-slate-200 sm:bg-white">
      <div className="flex-shrink-0 px-0 py-3 sm:border-b sm:border-slate-200 sm:px-5 sm:py-4">
        {showProfileCompletionPrompt ? (
          <ProfileCompletionPrompt t={t} />
        ) : null}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          {isPreview ? null : <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-0 sm:p-6">
        {isPreview ? (
          <div className="mb-4 px-2 text-center sm:mb-6" dir="rtl">
            <p className="text-lg font-bold text-slate-900">{t("previewTitle")}</p>
            <p className="mt-1 text-base text-slate-600">{t("previewSubtitle")}</p>
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" dir="rtl">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              showMatch={showMatchBar}
              locked={isPreview}
              onApply={onApply}
              onReport={onReport}
              onFavorite={onFavorite}
              onViewDetails={onViewDetails}
              applyingJobId={applyingJobId}
              reportingJobId={reportingJobId}
              favoritingJobId={favoritingJobId}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

// Reusable amber prompt that nags the candidate to finish their 10
// mandatory matching criteria. Visibility is controlled by the parent
// (`showProfileCompletionPrompt`) which already flips off the moment all
// criteria are filled in the candidate profile, so the prompt + CTA
// disappear together as soon as the candidate is ready.
function ProfileCompletionPrompt({
  t,
}: {
  t: ReturnType<typeof useTranslations<"candidateJobsGrid">>;
}) {
  return (
    <div className="mb-3 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <p className="text-md font-medium text-amber-800">{t("profilePrompt")}</p>
      {/* `?guide=required` opens the profile page's missing-required-fields
          guide and jumps to the first empty mandatory field. */}
      <Link
        href={PROFILE_REQUIRED_GUIDE_HREF}
        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
        {t("profilePromptCta")}
      </Link>
    </div>
  );
}
