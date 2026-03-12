"use client";

import { AlertTriangle, CheckCircle, Eye, FileEdit, FileUp, Loader2, Star, Wallet } from "lucide-react";
import { LANGUAGE_OPTIONS } from "@/lib/matching-criteria";

export type RecommendedJob = {
  id: string;
  company: string;
  title: string;
  iconUrl: string | null;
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
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
      <div className="flex items-start justify-between">
        <div className="flex-1 space-y-3">
          <div className="h-4 w-3/4 rounded bg-slate-200 animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-slate-200 animate-pulse" />
          <div className="flex gap-2">
            <div className="h-6 w-20 rounded-full bg-slate-200 animate-pulse" />
            <div className="h-6 w-16 rounded-full bg-slate-200 animate-pulse" />
          </div>
        </div>
        <div className="h-8 w-16 rounded-full bg-slate-200 animate-pulse ml-2" />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-slate-200 animate-pulse" />
        <div className="h-3 w-5/6 rounded bg-slate-200 animate-pulse" />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="h-6 w-24 rounded-full bg-slate-200 animate-pulse" />
        <div className="flex gap-2">
          <div className="h-8 w-20 rounded-full bg-slate-200 animate-pulse" />
          <div className="h-6 w-16 rounded bg-slate-200 animate-pulse" />
        </div>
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
  const languages = parseLanguages(job.languagesRequired);
  const description = job.description
    ? job.description.length > 120
      ? `${job.description.substring(0, 120)}...`
      : job.description
    : null;

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)] overflow-hidden">
      <div className="absolute inset-0 bg-slate-100/20 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-2xl z-10 flex items-center justify-center gap-3">
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onViewDetails(job.id)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-md transition-colors cursor-pointer"
            aria-label="View details"
          >
            <Eye className="h-4 w-4" />
          </button>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
            View Details
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </div>
        </div>
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onApply(job.id)}
            disabled={job.applied || applyingJobId === job.id}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 shadow-md transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed ${job.applied
              ? "text-green-600 hover:bg-green-50"
              : "text-[#2146f5] hover:bg-blue-50"
              }`}
            aria-label={job.applied ? "Application submitted" : "Apply"}
          >
            {applyingJobId === job.id ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : job.applied ? (
              <CheckCircle className="h-4 w-4" />
            ) : (
              <FileEdit className="h-4 w-4" />
            )}
          </button>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
            {job.applied
              ? "Application submitted"
              : applyingJobId === job.id
                ? "Applying..."
                : "Apply"}
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </div>
        </div>
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onFavorite(job.id)}
            disabled={favoritingJobId === job.id}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 shadow-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label={job.favorited ? "Remove favorite" : "Add to favorites"}
          >
            <Star
              className={`h-4 w-4 ${job.favorited ? "fill-[#F5B942] text-[#F5B942]" : ""}`}
            />
          </button>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
            {job.favorited ? "Remove Favorite" : "Add Favorite"}
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </div>
        </div>
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onReport(job.id)}
            disabled={reportingJobId === job.id}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-red-600 hover:bg-red-50 shadow-md transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            aria-label="Report job"
          >
            <AlertTriangle className="h-4 w-4" />
          </button>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
            Report
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </div>
        </div>
      </div>

      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-600">Publication date {formatPostedAt(job.postedAt)}</span>
            <span className="text-xs text-slate-500">Expiration date {formatPostedAt(getExpirationDate(job))}</span>
          </div>
          <div className="h-2 w-2 rounded-full bg-teal-500 flex-shrink-0" />
        </div>
        {job.iconUrl ? (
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
        ) : (
          <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-100 to-purple-200 border-2 border-purple-200 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-medium text-purple-300">
              {job.company.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* Company name */}
      <p className="text-xs text-slate-500 mb-2">{job.company}</p>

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
    </div>
  );
}

export default function CandidateJobsGrid({
  jobs,
  loading = false,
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
        <div className="flex-shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold">Recommended Jobs</h2>
          <p className="text-xs text-slate-500">
            Ranked by mandatory-criteria compatibility
          </p>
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
        <div className="flex-shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold">Recommended Jobs</h2>
          <p className="text-xs text-slate-500">
            Ranked by mandatory-criteria compatibility
          </p>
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
      <div className="flex-shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold">Recommended Jobs</h2>
        <p className="text-xs text-slate-500">
          Ranked by mandatory-criteria compatibility
        </p>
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
