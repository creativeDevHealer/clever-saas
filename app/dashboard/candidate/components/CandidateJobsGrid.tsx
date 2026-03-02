"use client";

import { Eye, Star } from "lucide-react";

type RecommendedJob = {
  id: string;
  company: string;
  title: string;
  location: string;
  agentType: string;
  employment: string;
  salaryRange: string;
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
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)]">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-900 truncate">{job.title}</h3>
          <p className="mt-1 text-sm text-slate-600">{job.company}</p>
          <p className="mt-1 text-xs text-slate-500">{job.location}</p>
        </div>
        <div className="flex items-center gap-2 ml-2">
          <button
            type="button"
            onClick={() => onFavorite(job.id)}
            disabled={favoritingJobId === job.id}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 disabled:opacity-50"
            aria-label={job.favorited ? "Remove favorite" : "Add to favorites"}
          >
            <Star
              className={`h-4 w-4 ${job.favorited ? "fill-[#F5B942] text-[#F5B942]" : ""
                }`}
            />
          </button>
          <span className="rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
            {job.match}%
          </span>
        </div>
      </div>

      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
            {job.agentType}
          </span>
          <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
            {job.employment}
          </span>
        </div>

        <div className="text-xs text-slate-600">
          <p>
            <span className="font-medium">Salary:</span> {job.salaryRange}
          </p>
          <p className="mt-1">
            <span className="font-medium">Posted:</span> {formatPostedAt(job.postedAt)}
          </p>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(job.id)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="inline h-3.5 w-3.5 mr-1.5" />
            View Details
          </button>
          <button
            type="button"
            onClick={() => onApply(job.id)}
            disabled={job.applied || applyingJobId === job.id}
            className="inline-flex items-center justify-center rounded-full bg-[#2146f5] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {job.applied
              ? "Application submitted"
              : applyingJobId === job.id
                ? "Applying..."
                : "Apply"}
          </button>
          <button
            type="button"
            onClick={() => onReport(job.id)}
            disabled={reportingJobId === job.id}
            className="text-xs font-semibold text-red-500 disabled:cursor-not-allowed disabled:text-red-300"
          >
            {reportingJobId === job.id ? "Reporting..." : "Report"}
          </button>
        </div>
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
