import { Mail, Star } from "lucide-react";

type ApplicationStatus = "new" | "contacted" | "interview" | "hired";

type JobApplication = {
  id: string;
  title: string;
  company: string;
  matchPercent: number;
  status: ApplicationStatus;
  updatedAt: string;
  bookmarked: boolean;
  note: string | null;
};

type CandidateApplicationsGridProps = {
  applications: JobApplication[];
  loading?: boolean;
  onWithdraw: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onViewNote: (note: string) => void;
  withdrawingId: string | null;
  bookmarkingId: string | null;
};

const statusUi: Record<ApplicationStatus, { label: string; className: string }> = {
  new: { label: "Application sent", className: "bg-[#EEF1FF] text-[#4B62D6]" },
  contacted: { label: "Contacted", className: "bg-[#E6F8F5] text-[#0f8f7d]" },
  interview: { label: "Interview scheduled", className: "bg-[#FFF4DE] text-[#A26A0A]" },
  hired: { label: "Hired", className: "bg-[#E7F8EA] text-[#3B8A4B]" },
};

function ApplicationCardSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)] animate-pulse">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded bg-slate-200" />
          <div className="h-3 w-1/2 rounded bg-slate-200" />
          <div className="h-3 w-1/3 rounded bg-slate-200" />
        </div>
        <div className="h-6 w-16 rounded-full bg-slate-200 ml-2" />
      </div>
      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-20 rounded-full bg-slate-200" />
          <div className="h-6 w-24 rounded-full bg-slate-200" />
        </div>
      </div>
      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
        <div className="flex gap-2">
          <div className="h-8 w-8 rounded-lg bg-slate-200" />
          <div className="h-8 w-8 rounded-lg bg-slate-200" />
        </div>
        <div className="h-8 w-24 rounded-lg bg-slate-200" />
      </div>
    </div>
  );
}

function ApplicationCard({
  application,
  onWithdraw,
  onToggleBookmark,
  onViewNote,
  withdrawingId,
  bookmarkingId,
}: {
  application: JobApplication;
  onWithdraw: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onViewNote: (note: string) => void;
  withdrawingId: string | null;
  bookmarkingId: string | null;
}) {
  const status = statusUi[application.status];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)]">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0 text-right">
          <h3 className="font-semibold text-slate-900 truncate">{application.title}</h3>
          <p className="mt-1 text-sm text-slate-600 truncate">{application.company}</p>
          <p className="mt-1 text-xs text-slate-400">Updated: {application.updatedAt}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ml-2 flex-shrink-0 ${status.className}`}>
          {status.label}
        </span>
      </div>

      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="rounded-full bg-[#E6F8F5] px-3 py-1 text-xs font-semibold text-[#0f8f7d]">
            Match {application.matchPercent}%
          </span>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {application.note ? (
            <button
              type="button"
              onClick={() => onViewNote(application.note!)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
              aria-label="View application note"
            >
              <Mail className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onToggleBookmark(application.id)}
            disabled={bookmarkingId === application.id}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 disabled:opacity-50"
            aria-label={application.bookmarked ? "Remove bookmark" : "Bookmark application"}
          >
            <Star
              className={`h-4 w-4 ${application.bookmarked ? "fill-[#F5B942] text-[#F5B942]" : ""}`}
            />
          </button>
        </div>
        <button
          type="button"
          onClick={() => onWithdraw(application.id)}
          disabled={withdrawingId === application.id}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {withdrawingId === application.id ? "Withdrawing..." : "Withdraw"}
        </button>
      </div>
    </div>
  );
}

export default function CandidateApplicationsGrid({
  applications,
  loading = false,
  onWithdraw,
  onToggleBookmark,
  onViewNote,
  withdrawingId,
  bookmarkingId,
}: CandidateApplicationsGridProps) {
  if (loading) {
    return (
      <section className="px-6 py-6" dir="ltr">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <ApplicationCardSkeleton key={index} />
          ))}
        </div>
      </section>
    );
  }

  if (applications.length === 0) {
    return (
      <section className="px-6 py-6" dir="ltr">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
          <p className="text-lg font-semibold text-slate-900">No applications found</p>
          <p className="mt-2 text-sm text-slate-600">
            Applications you submit will appear here.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-6" dir="ltr">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {applications.map((application) => (
          <ApplicationCard
            key={application.id}
            application={application}
            onWithdraw={onWithdraw}
            onToggleBookmark={onToggleBookmark}
            onViewNote={onViewNote}
            withdrawingId={withdrawingId}
            bookmarkingId={bookmarkingId}
          />
        ))}
      </div>
    </section>
  );
}
