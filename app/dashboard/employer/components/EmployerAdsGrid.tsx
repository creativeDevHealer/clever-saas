import { Car, Circle, FileUp, PencilLine, RefreshCcw, Rocket, Trash2, Users, Wallet } from "lucide-react";

import {
  type EmployerPosting,
  type EmployerPostingStatus,
  AGENT_LABELS,
} from "./ads-types";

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
import { LANGUAGE_OPTIONS } from "@/lib/matching-criteria";

type EmployerAdsGridProps = {
  postings: EmployerPosting[];
  loading?: boolean;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onPublish: (id: string) => void;
  onRenew: (id: string) => void;
  onClose: (id: string) => void;
  onViewCandidates?: (jobId: string, jobTitle: string) => void;
  // onOpenPurchase: () => void; // Commented out - purchase feature skipped
};

type JobCardHandlers = Pick<
  EmployerAdsGridProps,
  "onDelete" | "onEdit" | "onPublish" | "onRenew" | "onClose" | "onViewCandidates"
// | "onOpenPurchase" // Commented out - purchase feature skipped
>;

const statusUi: Record<
  EmployerPostingStatus,
  { label: string; className: string; hint: string }
> = {
  draft: {
    label: "Draft",
    className: "bg-[#EEF1FF] text-[#4B62D6]",
    hint: "Drafts are editable and do not consume quota.",
  },
  pending_payment: {
    // label: "Pending payment",
    label: 'Pending Publish',
    className: "bg-[#FFF4DE] text-[#A26A0A]",
    hint: "Ready to publish.",
  },
  live: {
    label: "Live",
    className: "bg-[#E8F7F5] text-[#12B29C]",
    hint: "Live postings cannot be paused/frozen.",
  },
  closed: {
    label: "Closed",
    className: "bg-[#EEF1FF] text-[#4B62D6]",
    hint: "Closed postings are archived and hidden from matches.",
  },
  expired: {
    label: "Expired",
    className: "bg-[#FCE9E7] text-[#F06C63]",
    hint: "Renewing requires available posting quota.",
  },
};

const dateFormatter = new Intl.DateTimeFormat("en-GB");

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return dateFormatter.format(date);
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

function renderPrimaryAction(
  posting: EmployerPosting,
  handlers: Pick<
    JobCardHandlers,
    | "onPublish"
    | "onRenew"
    | "onClose"
  >,
) {
  if (posting.status === "expired") {
    return (
      <button
        type="button"
        onClick={() => handlers.onRenew(posting.id)}
        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white"
      >
        <RefreshCcw className="h-3.5 w-3.5" />
        Renew
      </button>
    );
  }

  if (posting.status === "closed") {
    return (
      <span className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-400">
        Closed
      </span>
    );
  }

  return null;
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
  const ui = statusUi[posting.status];
  const criteriaValid = posting.mandatoryCount >= 10;
  const languages = parseLanguages(posting.languagesRequired ?? posting.languages);
  const description = posting.description
    ? posting.description.length > 120
      ? `${posting.description.substring(0, 120)}...`
      : posting.description
    : null;

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)] overflow-hidden">
      <div className="absolute inset-0 bg-slate-100/20 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-2xl z-10 flex items-center justify-center gap-3">
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => handlers.onViewCandidates?.(posting.id, posting.title)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-md transition-colors cursor-pointer"
            aria-label="View candidates"
          >
            <Users className="h-4 w-4" />
          </button>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
            View Candidates
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </div>
        </div>
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => handlers.onEdit(posting.id)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-md transition-colors cursor-pointer"
            aria-label="Edit posting"
          >
            <PencilLine className="h-4 w-4" />
          </button>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
            Edit
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </div>
        </div>
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => handlers.onDelete(posting.id)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-red-600 hover:bg-red-50 shadow-md transition-colors cursor-pointer"
            aria-label="Delete posting"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity cursor-pointer pointer-events-none z-20">
            Delete
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </div>
        </div>
      </div>

      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-600">
              Publication date {formatDate(posting.publishedAt || posting.createdAt)}
            </span>
            <span className="text-xs text-slate-500">
              Expiration date {formatDate(getExpirationDate(posting))}
            </span>
          </div>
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
        </div>
        <div className="flex items-center gap-1">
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
      </div>

      {(posting.anonymous || (posting.region && posting.region !== "-")) && (
        <p className="text-xs text-slate-500 mb-2">
          {posting.anonymous ? "Anonymous employer" : posting.region}
        </p>
      )}

      {/* Job title */}
      <h3 className="text-base font-semibold text-slate-900 mb-3">{posting.title}</h3>

      {/* Job description */}
      {description && (
        <p className="text-sm text-slate-600 mb-4 line-clamp-3">{description}</p>
      )}

      {/* Divider */}
      <div className="border-t border-slate-200 my-4" />

      {/* Salary information with icons */}
      {(posting.averageTotalCompensation || posting.baseSalary) && (
        <div className="flex items-center gap-4 mb-4">
          {posting.averageTotalCompensation && (
            <div className="flex items-center gap-1.5">
              <FileUp className="h-4 w-4 text-slate-500" />
              <div>
                <p className="text-xs text-slate-500">Maximum Salary</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatSalary(posting.averageTotalCompensation)}
                </p>
              </div>
            </div>
          )}
          {posting.baseSalary && (
            <div className="flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-slate-500" />
              <div>
                <p className="text-xs text-slate-500">Base Salary</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatSalary(posting.baseSalary)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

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
          <Circle
            className={`h-2.5 w-2.5 fill-current ${criteriaValid ? "text-[#12B29C]" : "text-[#F06C63]"
              }`}
          />
          {posting.mandatoryCount}/10
        </div>
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${ui.className}`}>
          {ui.label}
        </span>
        <span className="rounded-full bg-[#EEF3FF] px-3 py-1 text-xs font-semibold text-[#4B62D6]">
          {posting.applicants} {posting.applicants === 1 ? "applicant" : "applicants"}
        </span>
      </div>

      {(posting.status !== "draft" && posting.status !== "pending_payment") && (
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            {renderPrimaryAction(posting, handlers)}
            <div className="flex-1" />
          </div>
          <p className="mt-2 text-[11px] text-slate-400">{ui.hint}</p>
        </div>
      )}
      {(posting.status === "draft" || posting.status === "pending_payment") && (
        <div className="pt-2 border-t border-slate-100">
          <p className="text-[11px] text-slate-400">{ui.hint}</p>
        </div>
      )}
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
  // onOpenPurchase, // Commented out - purchase feature skipped
}: EmployerAdsGridProps) {
  if (loading) {
    return (
      <section className="px-6 py-6" dir="ltr">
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
      <section className="px-6 py-6" dir="ltr">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
          <p className="text-lg font-semibold text-slate-900">No job postings found</p>
          <p className="mt-2 text-sm text-slate-600">
            Create your first job posting to get started.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-6" dir="ltr">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {postings.map((posting) => (
          <JobCard
            key={posting.id}
            posting={posting}
            handlers={{ onDelete, onEdit, onPublish, onRenew, onClose, onViewCandidates }}
          />
        ))}
      </div>
    </section>
  );
}
