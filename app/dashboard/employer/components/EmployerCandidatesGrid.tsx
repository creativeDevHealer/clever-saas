"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Call, DocumentText, Eye } from "@/lib/iconsax";
import { StickyNote, X } from "lucide-react";

import { type EmployerAgentType } from "./ads-types";
import {
  type EmployerCandidateRow,
  type EmployerCandidateStage,
} from "./EmployerCandidatesTable";

const AGENT_MSG_KEY: Record<EmployerAgentType, `agents.${EmployerAgentType}`> = {
  phone: "agents.phone",
  frontline: "agents.frontline",
  hybrid: "agents.hybrid",
  field: "agents.field",
  retail_floor: "agents.retail_floor",
  manager: "agents.manager",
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

type EmployerCandidatesGridProps = {
  candidates: EmployerCandidateRow[];
  loading?: boolean;
  onAdvanceStage: (id: string) => void;
  onViewDetails: (candidateId: string, jobId: string) => void;
  onViewJob: (jobId: string) => void;
};

const stageClassName: Record<EmployerCandidateStage, string> = {
  new: "bg-[#EEF1FF] text-[#5C6CF6]",
  contacted: "bg-[#E8F7F5] text-[#12B29C]",
  interview: "bg-[#FFF4DE] text-[#A26A0A]",
  hired: "bg-[#E7F8EA] text-[#3B8A4B]",
};

function CandidateCardSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)] animate-pulse">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="h-10 w-10 rounded-full bg-slate-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/4 rounded bg-slate-200" />
            <div className="h-3 w-1/2 rounded bg-slate-200" />
          </div>
        </div>
        <div className="h-6 w-16 rounded-full bg-slate-200" />
      </div>
      <div className="space-y-3 mb-4">
        <div className="h-3 w-full rounded bg-slate-200" />
        <div className="flex items-center gap-2">
          <div className="h-6 w-20 rounded-full bg-slate-200" />
          <div className="h-6 w-16 rounded-full bg-slate-200" />
        </div>
      </div>
      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
        <div className="h-3 w-24 rounded bg-slate-200" />
        <div className="flex gap-2">
          <div className="h-8 w-8 rounded-full bg-slate-200" />
          <div className="h-8 w-28 rounded-lg bg-slate-200" />
        </div>
      </div>
    </div>
  );
}

function getInitials(name: string): string {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  return chunks[0].slice(0, 1).toUpperCase();
}

function CandidateCard({
  candidate,
  onAdvanceStage,
  onViewDetails,
  onViewJob,
  onViewNote,
}: {
  candidate: EmployerCandidateRow & {
    candidateId?: string;
    profilePictureUrl?: string | null;
    jobId?: string;
    rejected?: boolean;
    invited?: boolean;
    applied?: boolean;
    notRelevant?: boolean;
    note?: string | null;
  };
  onAdvanceStage: (id: string) => void;
  onViewDetails: (candidateId: string, jobId: string) => void;
  onViewJob: (jobId: string) => void;
  onViewNote: (note: string) => void;
}) {
  const t = useTranslations("employerCandidates");
  const tAds = useTranslations("employerAds");
  const hasNote = typeof candidate.note === "string" && candidate.note.trim().length > 0;

  const stageLabels = useMemo(
    () =>
      ({
        new: t("cardStageNew"),
        contacted: t("cardStageContacted"),
        interview: t("cardStageInterview"),
        hired: t("cardStageHired"),
      }) satisfies Record<EmployerCandidateStage, string>,
    [t],
  );

  const isProcessing = false;
  const isInvitedOnly = Boolean(candidate.invited && !candidate.applied);
  const stageLabel = stageLabels[candidate.stage];
  const stageClass = stageClassName[candidate.stage];
  const initials = getInitials(candidate.fullName);
  const advanceLabel =
    candidate.stage === "new"
      ? t("moveToContacted")
      : candidate.stage === "contacted"
        ? t("moveToInterview")
        : candidate.stage === "interview"
          ? t("markAsHired")
          : t("completed");
  const matchLabel = t("matchPercent", { percent: candidate.fitPercent });

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)] overflow-hidden">
      {/* Desktop hover overlay — hidden on touch widths since hover doesn't
          fire there; the inline strip below covers mobile. */}
      <div className="absolute inset-0 bg-slate-100/20 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-2xl z-10 hidden sm:flex items-center justify-center gap-3">
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onAdvanceStage(candidate.id)}
            disabled={candidate.stage === "hired" || isProcessing || isInvitedOnly}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-[#2146f5] shadow-md transition-colors ${candidate.stage === "hired" || isProcessing || isInvitedOnly
                ? "opacity-50 cursor-not-allowed"
                : "hover:bg-blue-50 cursor-pointer"
              }`}
            aria-label={advanceLabel}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          {!isProcessing && candidate.stage !== "hired" ? (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
              {advanceLabel}
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
            </div>
          ) : null}
        </div>
        {candidate.candidateId ? (
          <div className="relative group/btn">
            <button
              type="button"
              onClick={() => onViewDetails(candidate.candidateId!, candidate.jobId ?? "")}
              disabled={isProcessing}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-md transition-colors ${isProcessing ? "opacity-50 cursor-not-allowed" : "hover:bg-slate-50 cursor-pointer"
                }`}
              aria-label={t("viewDetails")}
            >
              <Eye className="h-4 w-4" />
            </button>
            {!isProcessing ? (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
                {t("viewCandidateDetailsTooltip")}
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
              </div>
            ) : null}
          </div>
        ) : null}
        {hasNote ? (
          <div className="relative group/btn">
            <button
              type="button"
              onClick={() => onViewNote(candidate.note as string)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-amber-300 text-amber-600 shadow-md transition-colors hover:bg-amber-50 cursor-pointer"
              aria-label={t("viewCandidateNote")}
            >
              <StickyNote className="h-4 w-4" />
            </button>
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
              {t("viewCandidateNote")}
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
            </div>
          </div>
        ) : null}
        {candidate.jobId ? (
          <div className="relative group/btn">
            <button
              type="button"
              onClick={() => onViewJob(candidate.jobId!)}
              disabled={isProcessing}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-md transition-colors ${isProcessing ? "opacity-50 cursor-not-allowed" : "hover:bg-slate-50 cursor-pointer"
                }`}
              aria-label={t("viewJobPosting")}
            >
              <DocumentText className="h-4 w-4" />
            </button>
            {!isProcessing ? (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
                {t("viewJobDetailsTooltip")}
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Mobile-only inline action strip. Hover overlays don't fire on
          touch, so the same actions need to be reachable as static
          buttons directly on the card. */}
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2 sm:hidden">
        <button
          type="button"
          onClick={() => onAdvanceStage(candidate.id)}
          disabled={candidate.stage === "hired" || isProcessing || isInvitedOnly}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#2146f5] ${candidate.stage === "hired" || isProcessing || isInvitedOnly
              ? "opacity-50 cursor-not-allowed"
              : "active:bg-blue-50 cursor-pointer"
            }`}
          aria-label={advanceLabel}
        >
          <ArrowRight className="h-4 w-4" />
        </button>
        {candidate.candidateId ? (
          <button
            type="button"
            onClick={() => onViewDetails(candidate.candidateId!, candidate.jobId ?? "")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 cursor-pointer"
            aria-label={t("viewDetails")}
          >
            <Eye className="h-4 w-4" />
          </button>
        ) : null}
        {hasNote ? (
          <button
            type="button"
            onClick={() => onViewNote(candidate.note as string)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-amber-600 cursor-pointer"
            aria-label={t("viewCandidateNote")}
            title={t("viewCandidateNote")}
          >
            <StickyNote className="h-4 w-4" />
          </button>
        ) : null}
        {candidate.jobId ? (
          <button
            type="button"
            onClick={() => onViewJob(candidate.jobId!)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 cursor-pointer"
            aria-label={t("viewJobPosting")}
          >
            <DocumentText className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="flex items-center justify-end mb-3 gap-2">
        {candidate.notRelevant ? (
          <span className="rounded-full bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 flex-shrink-0">
            {t("notRelevantBadge")}
          </span>
        ) : null}
        {candidate.invited && !candidate.applied ? (
          <span className="rounded-full bg-[#EEF1FF] px-3 py-1.5 text-xs font-semibold text-[#2146f5] flex-shrink-0">
            {t("invitedBadge")}
          </span>
        ) : null}
        {candidate.applied ? (
          <span className="rounded-full bg-[#E7F8EA] px-3 py-1.5 text-xs font-semibold text-[#2F7D3B] flex-shrink-0">
            {t("appliedBadge")}
          </span>
        ) : null}
        {candidate.rejected ? (
          <span className="rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800 flex-shrink-0">
            {t("rejected")}
          </span>
        ) : null}
      </div>

      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <p className="text-base font-semibold text-slate-900 truncate">{candidate.fullName}</p>
          <p className="text-xs text-slate-500 truncate mt-1">{candidate.targetRole}</p>
        </div>
        {candidate.profilePictureUrl ? (
          <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-slate-200 flex-shrink-0 ml-3 relative">
            <img
              src={candidate.profilePictureUrl}
              alt={candidate.fullName}
              className="h-full w-full object-cover"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = "none";
                const fallback = target.nextElementSibling as HTMLElement;
                if (fallback) {
                  fallback.classList.remove("hidden");
                }
              }}
            />
            <div className="hidden absolute inset-0 h-full w-full bg-gradient-to-br from-purple-100 to-purple-200 flex items-center justify-center">
              <span className="text-sm font-medium text-purple-300">{initials}</span>
            </div>
          </div>
        ) : (
          <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-100 to-purple-200 border-2 border-slate-200 flex items-center justify-center flex-shrink-0 ml-3">
            <span className="text-sm font-medium text-purple-300">{initials}</span>
          </div>
        )}
      </div>

      <div className="text-sm text-slate-700 mb-3">
        <p className="font-medium truncate">{candidate.postedFor}</p>
      </div>

      <div className="flex items-center gap-2 flex-wrap mb-4">
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
          <Call className="h-3.5 w-3.5 text-slate-500" />
          {tAds(AGENT_MSG_KEY[candidate.agentType])}
        </span>
      </div>

      <div className="border-t border-slate-200 my-4" />

      <div className="text-xs text-slate-500 mb-4">
        <p>
          <span className="font-medium">{t("lastActivity")}</span> {candidate.lastActivity}
        </p>
      </div>

      <MatchProgressBar match={candidate.fitPercent} label={matchLabel} />
    </div>
  );
}

export default function EmployerCandidatesGrid({
  candidates,
  loading = false,
  onAdvanceStage,
  onViewDetails,
  onViewJob,
}: EmployerCandidatesGridProps) {
  const t = useTranslations("employerCandidates");
  const [noteToView, setNoteToView] = useState<string | null>(null);

  if (loading) {
    return (
      <section className="px-4 py-6 sm:px-6" dir="rtl">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <CandidateCardSkeleton key={index} />
          ))}
        </div>
      </section>
    );
  }

  if (candidates.length === 0) {
    return (
      <section className="px-4 py-6 sm:px-6" dir="rtl">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
          <p className="text-lg font-semibold text-slate-900">{t("emptyTitle")}</p>
          <p className="mt-2 text-sm text-slate-600">{t("emptySubtitle")}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-6" dir="rtl">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {candidates.map((candidate) => (
          <CandidateCard
            key={candidate.id}
            candidate={candidate}
            onAdvanceStage={onAdvanceStage}
            onViewDetails={onViewDetails}
            onViewJob={onViewJob}
            onViewNote={setNoteToView}
          />
        ))}
      </div>
      <CandidateNoteDialog note={noteToView} onClose={() => setNoteToView(null)} />
    </section>
  );
}

function CandidateNoteDialog({ note, onClose }: { note: string | null; onClose: () => void }) {
  const t = useTranslations("employerCandidates");
  if (note == null) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      dir="rtl"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-slate-900/50" aria-hidden />
      <div
        className="relative z-10 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <StickyNote className="h-4 w-4 text-amber-500" aria-hidden />
            {t("applicationNoteTitle")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label={t("ariaCloseModal")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
          {note.trim().length > 0 ? note : t("noteEmpty")}
        </p>
      </div>
    </div>
  );
}
