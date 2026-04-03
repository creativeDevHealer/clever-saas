"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, Loader2, Mail, Star, X } from "lucide-react";
import { toast } from "sonner";

type ApplicationStatus = "new" | "contacted" | "interview" | "hired";

type JobApplication = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  employerAnonymous?: boolean;
  matchPercent: number;
  status: ApplicationStatus;
  updatedAt: string;
  bookmarked: boolean;
  note: string | null;
};

type CandidateApplicationsGridProps = {
  applications: JobApplication[];
  loading?: boolean;
  onWithdraw: (id: string) => Promise<boolean>;
  onToggleBookmark: (id: string) => void;
  onViewNote: (applicationId: string) => void;
  onViewJobDetails: (jobId: string) => void;
  withdrawingId: string | null;
  bookmarkingId: string | null;
};

const statusClassName: Record<ApplicationStatus, string> = {
  new: "bg-[#EEF1FF] text-[#4B62D6]",
  contacted: "bg-[#E6F8F5] text-[#0f8f7d]",
  interview: "bg-[#FFF4DE] text-[#A26A0A]",
  hired: "bg-[#E7F8EA] text-[#3B8A4B]",
};

function MatchProgressBar({ match, label }: { match: number; label: string }) {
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
            width: "calc(33.33% - 4px)",
          }}
        />
        <div
          className="absolute left-0 top-0 h-full bg-[#02A391] rounded-full"
          style={{
            left: "calc(66.66% + 2px)",
            width: "calc(33.34% - 2px)",
          }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-2 shadow-md transition-all duration-300 z-10"
          style={{
            left: `calc(${circlePosition}% - 10px)`,
            borderColor: borderColor,
          }}
        />
      </div>
      <div className="mt-2 w-full text-right">
        <span className="text-sm font-semibold text-slate-900">{label}</span>
      </div>
    </div>
  );
}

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
  onViewJobDetails,
  withdrawingId,
  bookmarkingId,
}: {
  application: JobApplication;
  onWithdraw: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onViewNote: (applicationId: string) => void;
  onViewJobDetails: (jobId: string) => void;
  withdrawingId: string | null;
  bookmarkingId: string | null;
}) {
  const t = useTranslations("candidateApplications");

  const statusLabel = useMemo(() => {
    const labels: Record<ApplicationStatus, string> = {
      new: t("statusApplicationSent"),
      contacted: t("statusContacted"),
      interview: t("statusInterviewScheduled"),
      hired: t("statusHired"),
    };
    return labels[application.status];
  }, [application.status, t]);

  const statusClass = statusClassName[application.status];
  const isWithdrawing = withdrawingId === application.id;
  const isBookmarking = bookmarkingId === application.id;
  const isProcessing = isWithdrawing || isBookmarking;
  const matchLabel = t("matchPercent", { percent: application.matchPercent });

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)] overflow-hidden">
      <div className="absolute inset-0 bg-slate-100/20 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-2xl z-10 flex items-center justify-center gap-3">
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onViewJobDetails(application.jobId)}
            disabled={isProcessing}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-md transition-colors ${isProcessing ? "opacity-50 cursor-not-allowed" : "hover:bg-slate-50 cursor-pointer"
              }`}
            aria-label={t("viewJobDetails")}
          >
            <Eye className="h-4 w-4" />
          </button>
          {!isProcessing ? (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
              {t("viewJobDetailsTooltip")}
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
            </div>
          ) : null}
        </div>
        {application.note ? (
          <div className="relative group/btn">
            <button
              type="button"
              onClick={() => onViewNote(application.id)}
              disabled={isProcessing}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-md transition-colors ${isProcessing ? "opacity-50 cursor-not-allowed" : "hover:bg-slate-50 cursor-pointer"
                }`}
              aria-label={t("viewNote")}
            >
              <Mail className="h-4 w-4" />
            </button>
            {!isProcessing ? (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
                {t("viewNoteTooltip")}
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onToggleBookmark(application.id)}
            disabled={isBookmarking}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 shadow-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${application.bookmarked ? "text-[#F5B942] hover:bg-yellow-50" : "text-slate-500 hover:bg-slate-50"
              }`}
            aria-label={application.bookmarked ? t("removeBookmark") : t("addBookmark")}
          >
            <Star
              className={`h-4 w-4 ${application.bookmarked ? "fill-[#F5B942] text-[#F5B942]" : ""}`}
            />
          </button>
          {!isBookmarking ? (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
              {application.bookmarked ? t("bookmarkRemove") : t("bookmarkAdd")}
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
            </div>
          ) : null}
        </div>
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onWithdraw(application.id)}
            disabled={isWithdrawing}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-red-600 shadow-md transition-colors cursor-pointer ${isWithdrawing ? "opacity-50 cursor-not-allowed" : "hover:bg-red-50 cursor-pointer"
              }`}
            aria-label={t("withdrawAria")}
          >
            <X className="h-4 w-4" />
          </button>
          {!isWithdrawing ? (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
              {t("withdrawTooltip")}
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-end mb-3">
        <span className={`rounded-full px-3 py-1.5 text-xs font-semibold flex-shrink-0 ${statusClass}`}>
          {statusLabel}
        </span>
      </div>

      <div className="mb-3">
        <h3 className="text-base font-semibold text-slate-900 truncate mb-1">{application.title}</h3>
        {!application.employerAnonymous && application.company ? (
          <p className="text-xs text-slate-500 truncate">{application.company}</p>
        ) : null}
        <p className="text-xs text-slate-400 mt-1">{t("updated", { date: application.updatedAt })}</p>
      </div>

      <MatchProgressBar match={application.matchPercent} label={matchLabel} />
    </div>
  );
}

export default function CandidateApplicationsGrid({
  applications,
  loading = false,
  onWithdraw,
  onToggleBookmark,
  onViewNote,
  onViewJobDetails,
  withdrawingId,
  bookmarkingId,
}: CandidateApplicationsGridProps) {
  const t = useTranslations("candidateApplications");
  const [confirmWithdrawApplication, setConfirmWithdrawApplication] = useState<JobApplication | null>(null);
  const confirmWithdrawInFlight =
    confirmWithdrawApplication != null && withdrawingId === confirmWithdrawApplication.id;

  if (loading) {
    return (
      <section className="px-6 py-6" dir="rtl">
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
      <section className="px-6 py-6" dir="rtl">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
          <p className="text-lg font-semibold text-slate-900">{t("emptyTitle")}</p>
          <p className="mt-2 text-sm text-slate-600">{t("emptySubtitle")}</p>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="px-6 py-6" dir="rtl">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {applications.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              onWithdraw={() => setConfirmWithdrawApplication(application)}
              onToggleBookmark={onToggleBookmark}
              onViewNote={onViewNote}
              onViewJobDetails={onViewJobDetails}
              withdrawingId={withdrawingId}
              bookmarkingId={bookmarkingId}
            />
          ))}
        </div>
      </section>

      {confirmWithdrawApplication ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="candidate-withdraw-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl" dir="rtl">
            <h3 id="candidate-withdraw-confirm-title" className="text-lg font-semibold text-slate-900">
              {t("withdrawConfirmTitle")}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {t("withdrawConfirmBody", { title: confirmWithdrawApplication.title })}
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={confirmWithdrawInFlight}
                onClick={() => setConfirmWithdrawApplication(null)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={confirmWithdrawInFlight}
                onClick={async () => {
                  const id = confirmWithdrawApplication.id;
                  const ok = await onWithdraw(id);
                  if (ok) {
                    toast.success(t("withdrawSuccess"));
                    setConfirmWithdrawApplication(null);
                  }
                }}
                className="inline-flex h-10 min-w-[148px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
              >
                {confirmWithdrawInFlight ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  </>
                ) : (
                  t("confirmWithdraw")
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
