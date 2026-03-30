"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle,
  Eye,
  FileEdit,
  FileUp,
  Loader2,
  MoreVertical,
  Star,
  Wallet,
} from "lucide-react";
import { LANGUAGE_OPTIONS } from "@/lib/matching-criteria";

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
};

function getExpirationDate(job: RecommendedJob): string | null {
  if (job.expiresAt) {
    return job.expiresAt;
  }
  const publishedAt = job.postedAt;
  const adDurationWeeks = job.adDuration;
  if (publishedAt && adDurationWeeks != null && adDurationWeeks > 0) {
    const base = new Date(publishedAt);
    const expires = new Date(base.getTime() + adDurationWeeks * 7 * 24 * 60 * 60 * 1000);
    return expires.toISOString();
  }
  return null;
}

type CandidateJobsGridProps = {
  jobs: RecommendedJob[];
  loading?: boolean;
  showProfileCompletionPrompt?: boolean;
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

function getLanguageLabel(value: string): string {
  const option = LANGUAGE_OPTIONS.find((opt) => opt.value === value.toLowerCase());
  return option?.label ?? value;
}

function formatSalary(amount: number | null): string {
  if (!amount) return "-";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function MatchProgressBar({ match }: { match: number }) {
  const matchPercent = Math.max(0, Math.min(100, match));
  const circlePosition = matchPercent;

  let borderColor = "#02A391";
  if (matchPercent <= 33.33) {
    borderColor = "#FF98BD";
  } else if (matchPercent <= 66.66) {
    borderColor = "#FFB561";
  }

  return (
    <div className="mt-4 pt-4 border-t border-slate-200">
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
      <div className="mt-2 flex justify-end">
        <span className="text-sm font-semibold text-slate-900">
          {matchPercent}% Match
        </span>
      </div>
    </div>
  );
}

function JobCardSkeleton() {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
      <div className="flex items-start justify-between mb-3">
        <div className="space-y-2">
          <div className="h-3 w-36 rounded bg-slate-200 animate-pulse" />
          <div className="h-3 w-32 rounded bg-slate-200 animate-pulse" />
        </div>
        <div className="flex items-center gap-1">
          <div className="h-12 w-12 rounded-full bg-slate-200 animate-pulse" />
          <div className="h-9 w-9 rounded-lg bg-slate-200 animate-pulse" />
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
  onApply,
  onReport,
  onFavorite,
  onViewDetails,
  applyingJobId,
  reportingJobId,
  favoritingJobId,
}: {
  job: RecommendedJob;
  onApply: (id: string) => void;
  onReport: (id: string) => void;
  onFavorite: (id: string) => void;
  onViewDetails: (id: string) => void;
  applyingJobId: string | null;
  reportingJobId: string | null;
  favoritingJobId: string | null;
}) {
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [actionsMenuShouldRender, setActionsMenuShouldRender] = useState(false);
  const [actionsMenuVisible, setActionsMenuVisible] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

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

  const languages = parseLanguages(job.languagesRequired);
  const description = job.description
    ? job.description.length > 120
      ? `${job.description.substring(0, 120)}...`
      : job.description
    : null;

  const isApplying = applyingJobId === job.id;
  const hideEmployer = Boolean(job.anonymousEmployer);

  return (
    <div className="relative flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)]">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs text-slate-600">Publication date {formatPostedAt(job.postedAt)}</span>
            <span className="text-xs text-slate-500">Expiration date {formatPostedAt(getExpirationDate(job))}</span>
          </div>
          <div className="h-2 w-2 rounded-full bg-teal-500 flex-shrink-0" />
        </div>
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
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-100 to-purple-200 border-2 border-purple-200 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-medium text-purple-300">
                {job.company.charAt(0).toUpperCase()}
              </span>
            </div>
          ) : null}
          <div ref={actionsMenuRef} className="relative flex-shrink-0">
            <button
              type="button"
              onClick={() => setActionsMenuOpen((open) => !open)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer"
              aria-expanded={actionsMenuOpen}
              aria-haspopup="menu"
              aria-label="More job actions"
            >
              <MoreVertical
                className={`h-5 w-5 transition-transform duration-200 ${actionsMenuOpen ? "rotate-90" : ""}`}
              />
            </button>
            {actionsMenuShouldRender ? (
              <div
                className={`absolute right-0 top-full z-40 mt-1 w-44 origin-top-right overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-[0_10px_40px_rgba(15,23,42,0.15)] transition-all duration-200 ease-out ${actionsMenuVisible ? "translate-y-0 scale-100 opacity-100" : "-translate-y-1 scale-95 opacity-0"}`}
                role="menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onViewDetails(job.id);
                    setActionsMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  <Eye className="h-4 w-4 shrink-0 text-slate-500" />
                  View details
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onFavorite(job.id);
                    setActionsMenuOpen(false);
                  }}
                  disabled={favoritingJobId === job.id}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {favoritingJobId === job.id ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-500" />
                  ) : (
                    <Star
                      className={`h-4 w-4 shrink-0 ${job.favorited ? "fill-[#F5B942] text-[#F5B942]" : "text-slate-500"}`}
                    />
                  )}
                  {job.favorited ? "Remove favorite" : "Add to favorites"}
                </button>
                {/* <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onReport(job.id);
                    setActionsMenuOpen(false);
                  }}
                  disabled={reportingJobId === job.id}
                  className="flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2.5 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {reportingJobId === job.id ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                  )}
                  Report job
                </button> */}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {!hideEmployer && job.company ? (
        <p className="text-xs text-slate-500 mb-2">{job.company}</p>
      ) : null}

      {/* Job title */}
      <h3 className="text-base font-semibold text-slate-900 mb-3">{job.title}</h3>

      {/* Job description */}
      {description && (
        <p className="text-sm text-slate-600 mb-4 line-clamp-3">{description}</p>
      )}

      {/* Divider */}
      <div className="border-t border-slate-200 my-4" />

      {/* Salary information with icons */}
      <div className="flex items-center gap-4 mb-4">
        {job.averageTotalCompensation && (
          <div className="flex items-center gap-1.5">
            <FileUp className="h-4 w-4 text-slate-500" />
            <div>
              <p className="text-xs text-slate-500">Maximum Salary</p>
              <p className="text-sm font-semibold text-slate-900">
                {formatSalary(job.averageTotalCompensation)}
              </p>
            </div>
          </div>
        )}
        {job.baseSalary && (
          <div className="flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-slate-500" />
            <div>
              <p className="text-xs text-slate-500">Base Salary</p>
              <p className="text-sm font-semibold text-slate-900">
                {formatSalary(job.baseSalary)}
              </p>
            </div>
          </div>
        )}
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

      <MatchProgressBar match={job.match} />

      <div className="mt-auto w-full pt-4">
        <button
          type="button"
          onClick={() => onApply(job.id)}
          disabled={job.applied || isApplying}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${job.applied
            ? "border-green-200 bg-green-50 text-green-800 cursor-default"
            : isApplying
              ? "border-slate-300 bg-white text-slate-600 cursor-wait"
              : "border-[#2146f5]/40 bg-white text-[#2146f5] hover:border-[#2146f5] hover:bg-blue-50/80 cursor-pointer"
            }`}
          aria-label={job.applied ? "Application submitted" : "Apply to job"}
        >
          {isApplying ? (
            <>
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              Applying…
            </>
          ) : job.applied ? (
            <>
              <CheckCircle className="h-4 w-4 shrink-0" />
              Application submitted
            </>
          ) : (
            <>
              <FileEdit className="h-4 w-4 shrink-0" />
              Apply Job
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default function CandidateJobsGrid({
  jobs,
  loading = false,
  showProfileCompletionPrompt = false,
  onApply,
  onReport,
  onFavorite,
  onViewDetails,
  applyingJobId,
  reportingJobId,
  favoritingJobId,
}: CandidateJobsGridProps) {
  if (loading) {
    return (
      <section className="flex flex-col h-full rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex-shrink-0 border-b border-slate-200 px-5 py-4">
          {showProfileCompletionPrompt ? (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              You have not completed the 10 mandatory criterias yet. To receive more accurate match percentages, please complete your profile.
            </p>
          ) : null}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Recommended Jobs</h2>
            <p className="text-xs text-slate-500">
              Ranked by profile compatibility
            </p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" dir="ltr">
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
      <section className="flex flex-col h-full rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex-shrink-0 border-b border-slate-200 px-5 py-4">
          {showProfileCompletionPrompt ? (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              You have not completed the 10 mandatory criterias yet. To receive more accurate match percentages, please complete your profile.
            </p>
          ) : null}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Recommended Jobs</h2>
            <p className="text-xs text-slate-500">
              Ranked by profile compatibility
            </p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-12 text-center">
          <p className="text-lg font-semibold text-slate-900">No matched jobs yet</p>
          <p className="mt-2 text-sm text-slate-600">
            Check back later for new job opportunities that match your profile.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col h-full rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex-shrink-0 border-b border-slate-200 px-5 py-4">
        {showProfileCompletionPrompt ? (
          <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            You have not completed the 10 mandatory criterias yet. To receive more accurate match percentages, please complete your profile.
          </p>
        ) : null}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Recommended Jobs</h2>
          <p className="text-xs text-slate-500">
            Ranked by profile compatibility
          </p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" dir="ltr">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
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
