import { Car, Circle, PencilLine, RefreshCcw, Rocket, Trash2 } from "lucide-react";

import {
  type EmployerPosting,
  type EmployerPostingStatus,
  AGENT_LABELS,
} from "./ads-types";

type EmployerAdsGridProps = {
  postings: EmployerPosting[];
  loading?: boolean;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onPublish: (id: string) => void;
  onRenew: (id: string) => void;
  onClose: (id: string) => void;
  // onOpenPurchase: () => void; // Commented out - purchase feature skipped
};

type JobCardHandlers = Pick<
  EmployerAdsGridProps,
  "onDelete" | "onEdit" | "onPublish" | "onRenew" | "onClose"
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

function renderPrimaryAction(
  posting: EmployerPosting,
  handlers: Pick<
    JobCardHandlers,
    | "onPublish"
    | "onRenew"
    | "onEdit"
    | "onClose"
  >,
) {
  if (posting.status === "draft" && posting.mandatoryCount < 10) {
    return (
      <button
        type="button"
        onClick={() => handlers.onEdit(posting.id)}
        className="inline-flex items-center justify-center rounded-lg border border-[#2146f5] px-3 py-1.5 text-xs font-semibold text-[#2146f5]"
      >
        Complete criteria
      </button>
    );
  }

  if (posting.status === "pending_payment") {
    return (
      <button
        type="button"
        onClick={() => handlers.onPublish(posting.id)}
        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white"
      >
        <Rocket className="h-3.5 w-3.5" />
        Publish Job
      </button>
    );
  }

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

  if (posting.status === "live") {
    return (
      <button
        type="button"
        onClick={() => handlers.onClose(posting.id)}
        className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600"
      >
        Close ad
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

  return (
    <button
      type="button"
      onClick={() => handlers.onPublish(posting.id)}
      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white"
    >
      <Rocket className="h-3.5 w-3.5" />
      Publish
    </button>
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

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)]">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-900 truncate">{posting.title}</h3>
          <p className="mt-1 text-xs text-slate-500">{posting.region}</p>
          {posting.anonymous ? (
            <p className="mt-2 inline-flex rounded-full bg-[#EEF1FF] px-2.5 py-1 text-[11px] font-semibold text-[#4B62D6]">
              Anonymous posting
            </p>
          ) : null}
        </div>
        <div className="flex gap-1 ml-2">
          <button
            type="button"
            onClick={() => handlers.onEdit(posting.id)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
            aria-label="Edit posting"
          >
            <PencilLine className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handlers.onDelete(posting.id)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
            aria-label="Delete posting"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          {/* <div className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
            <Car className="h-3.5 w-3.5 text-slate-500" />
            {AGENT_LABELS[posting.agentType]}
          </div> */}
          <div className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            <Circle
              className={`h-2.5 w-2.5 fill-current ${criteriaValid ? "text-[#12B29C]" : "text-[#F06C63]"
                }`}
            />
            {posting.mandatoryCount}/10
          </div>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${ui.className}`}
          >
            {ui.label}
          </span>
        </div>

        <div className="text-xs text-slate-600 space-y-1">
          <p>
            <span className="font-medium">Published:</span> {formatDate(posting.publishedAt)}
          </p>
          <p>
            <span className="font-medium">Expires:</span> {formatDate(posting.expiresAt)}
          </p>
          <p>
            <span className="font-medium">Created:</span> {formatDate(posting.createdAt)}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="rounded-full bg-[#EEF3FF] px-3 py-1 text-xs font-semibold text-[#4B62D6]">
            {posting.applicants} {posting.applicants === 1 ? "applicant" : "applicants"}
          </span>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100">
        {renderPrimaryAction(posting, handlers)}
        <p className="mt-2 text-[11px] text-slate-400">{ui.hint}</p>
      </div>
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
            handlers={{ onDelete, onEdit, onPublish, onRenew, onClose }}
          />
        ))}
      </div>
    </section>
  );
}
