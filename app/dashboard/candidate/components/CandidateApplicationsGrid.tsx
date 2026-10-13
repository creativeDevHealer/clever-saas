"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Building, Sms, Star, Wallet } from "@/lib/iconsax";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { translateCriterionValue } from "@/lib/matching-criteria-labels";

type ApplicationStatus = "new" | "contacted" | "interview" | "hired";

type JobApplication = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  logoUrl: string | null;
  employerAnonymous?: boolean;
  description: string | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  languagesRequired: string | null;
  publishedAt: string | null;
  matchPercent: number;
  status: ApplicationStatus;
  updatedAt: string;
  bookmarked: boolean;
  invited?: boolean;
  note: string | null;
};

function formatPostedAt(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function parseLanguages(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

function formatSalary(amount: number | null, locale: string): string {
  if (amount == null) return "-";
  return new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-GB", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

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
  const tg = useTranslations("candidateJobsGrid");
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();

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
  const matchLabel = t("matchPercent", { percent: application.matchPercent });
  const hideEmployer = Boolean(application.employerAnonymous);
  const description = application.description ?? null;
  const descriptionPreview = description
    ? description.length > 100
      ? `${description.substring(0, 100)}...`
      : description
    : null;
  const languages = parseLanguages(application.languagesRequired);

  const open = () => onViewJobDetails(application.jobId);

  return (
    <div
      dir="rtl"
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
      className="relative flex h-full min-w-0 cursor-pointer flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_24px_48px_rgba(15,23,42,0.12)] sm:p-5"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-1 flex-shrink-0">
          {!hideEmployer && application.logoUrl ? (
            <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-slate-200 flex-shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={application.logoUrl}
                alt={application.company}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Crect fill='%23e9d5ff' width='48' height='48'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='10'%3ELogo%3C/text%3E%3C/svg%3E";
                }}
              />
            </div>
          ) : !hideEmployer ? (
            <div
              className="h-12 w-12 rounded-full bg-gradient-to-br from-[#EEF1FF] to-[#dfe5ff] border-2 border-[#dfe5ff] flex items-center justify-center flex-shrink-0 text-[#4f68ff]"
              role="img"
              aria-label={application.company || undefined}
            >
              <Building className="h-5 w-5" aria-hidden />
            </div>
          ) : (
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-slate-200 bg-slate-100 text-slate-400"
              aria-label={t("anonymousEmployer")}
              role="img"
            >
              <Building className="h-5 w-5" aria-hidden />
            </div>
          )}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleBookmark(application.id);
            }}
            disabled={isBookmarking}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={application.bookmarked ? t("bookmarkRemove") : t("bookmarkAdd")}
            aria-label={application.bookmarked ? t("removeBookmark") : t("addBookmark")}
          >
            {isBookmarking ? (
              <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
            ) : (
              <Star
                className={`h-4 w-4 ${application.bookmarked ? "fill-[#F5B942] text-[#F5B942]" : "text-slate-500"}`}
              />
            )}
          </button>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          {application.invited ? (
            <span className="rounded-full bg-[#EEF1FF] px-3 py-1.5 text-xs font-semibold text-[#2146f5] flex-shrink-0">
              {t("invitedBadge")}
            </span>
          ) : null}
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-semibold flex-shrink-0 ${statusClass}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      <p className="mb-2 text-xs text-slate-500">
        {hideEmployer ? t("anonymousEmployer") : application.company || "-"}
      </p>

      <h3
        className="mb-3 min-w-0 truncate text-base font-semibold text-slate-900"
        title={application.title}
      >
        {application.title}
      </h3>

      {descriptionPreview ? (
        <p className="mb-2 text-sm text-slate-600 line-clamp-3 sm:mb-4 sm:min-h-[3.75rem]">
          {descriptionPreview}
        </p>
      ) : null}

      <div className="border-t border-slate-200 my-2 sm:my-4" />

      {/* Salary + languages share a row so the language chip wraps next
          to the salary blocks instead of taking a whole line. Matches
          the recommended-jobs and employer cards for visual consistency
          across every place a candidate sees a job card. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-2 sm:mb-4">
        <div className="flex items-center gap-1.5">
          <Wallet className="h-4 w-4 text-slate-500 shrink-0" />
          <div>
            <p className="text-xs text-slate-500">{tg("averageSalary")}</p>
            <p className="text-sm font-semibold text-slate-900">
              {application.averageTotalCompensation != null
                ? formatSalary(application.averageTotalCompensation, locale)
                : tg("salaryConfidential")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Wallet className="h-4 w-4 text-slate-500 shrink-0" />
          <div>
            <p className="text-xs text-slate-500">{tg("baseSalary")}</p>
            <p className="text-sm font-semibold text-slate-900">
              {application.baseSalary != null
                ? formatSalary(application.baseSalary, locale)
                : tg("salaryConfidential")}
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

      <MatchProgressBar match={application.matchPercent} label={matchLabel} />

      <div className="mt-auto flex items-center justify-between gap-2 pt-2 sm:pt-4">
        <p className="text-xs text-slate-400">
          {t("updated", { date: application.updatedAt })}
        </p>
        <div className="flex items-center gap-1">
          {application.note ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onViewNote(application.id);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label={t("viewNote")}
              title={t("viewNoteTooltip")}
            >
              <Sms className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onWithdraw(application.id);
            }}
            disabled={isWithdrawing}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            aria-label={t("withdrawAria")}
            title={t("withdrawTooltip")}
          >
            {isWithdrawing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <X className="h-4 w-4" />
            )}
          </button>
        </div>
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
