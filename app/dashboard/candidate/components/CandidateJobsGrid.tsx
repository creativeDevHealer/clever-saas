"use client";

import { Eye, FileUp, Star, Wallet } from "lucide-react";
import { LANGUAGE_OPTIONS } from "@/lib/matching-criteria";

type RecommendedJob = {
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
  applied: boolean;
  favorited?: boolean;
};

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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)]">
      {/* Header: Publication date with colored dot and company logo */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-600">Publication date {formatPostedAt(job.postedAt)}</span>
          <div className="h-2 w-2 rounded-full bg-teal-500" />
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

      {/* Action buttons */}
      <div className="flex flex-col gap-2 pt-2">
        <button
          type="button"
          onClick={() => onApply(job.id)}
          disabled={job.applied || applyingJobId === job.id}
          className="inline-flex items-center justify-center rounded-lg bg-[#2146f5] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300 transition-colors"
        >
          {job.applied
            ? "Application submitted"
            : applyingJobId === job.id
              ? "Applying..."
              : "Apply"}
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(job.id)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Eye className="inline h-3.5 w-3.5 mr-1.5" />
            View Details
          </button>
          <button
            type="button"
            onClick={() => onFavorite(job.id)}
            disabled={favoritingJobId === job.id}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 disabled:opacity-50 hover:bg-slate-50 transition-colors"
            aria-label={job.favorited ? "Remove favorite" : "Add to favorites"}
          >
            <Star
              className={`h-4 w-4 ${job.favorited ? "fill-[#F5B942] text-[#F5B942]" : ""}`}
            />
          </button>
        </div>
        <button
          type="button"
          onClick={() => onReport(job.id)}
          disabled={reportingJobId === job.id}
          className="text-xs font-semibold text-red-500 disabled:cursor-not-allowed disabled:text-red-300 hover:text-red-600 transition-colors"
        >
          {reportingJobId === job.id ? "Reporting..." : "Report"}
        </button>
      </div>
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
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold">Recommended Jobs</h2>
          <p className="text-xs text-slate-500">
            Ranked by mandatory-criteria compatibility
          </p>
        </div>
        <div className="p-6">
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
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold">Recommended Jobs</h2>
          <p className="text-xs text-slate-500">
            Ranked by mandatory-criteria compatibility
          </p>
        </div>
        <div className="p-12 text-center">
          <p className="text-lg font-semibold text-slate-900">No matched jobs yet</p>
          <p className="mt-2 text-sm text-slate-600">
            Check back later for new job opportunities that match your profile.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold">Recommended Jobs</h2>
        <p className="text-xs text-slate-500">
          Ranked by mandatory-criteria compatibility
        </p>
      </div>
      <div className="p-6">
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
