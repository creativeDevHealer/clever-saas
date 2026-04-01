import { ArrowRight, Eye, FileText, MessageSquare, Phone, User } from "lucide-react";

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

import { type EmployerAgentType, AGENT_LABELS } from "./ads-types";
import {
  type EmployerCandidateRow,
  type EmployerCandidateStage,
} from "./EmployerCandidatesTable";

type EmployerCandidatesGridProps = {
  candidates: EmployerCandidateRow[];
  loading?: boolean;
  onAdvanceStage: (id: string) => void;
  onMessage: (id: string) => void;
  onViewDetails: (candidateId: string) => void;
  onViewJob: (jobId: string) => void;
  processingMessageId?: string | null;
};

const stageUi: Record<EmployerCandidateStage, { label: string; className: string }> = {
  new: { label: "New", className: "bg-[#EEF1FF] text-[#5C6CF6]" },
  contacted: { label: "Contacted", className: "bg-[#E8F7F5] text-[#12B29C]" },
  interview: { label: "Interview", className: "bg-[#FFF4DE] text-[#A26A0A]" },
  hired: { label: "Hired", className: "bg-[#E7F8EA] text-[#3B8A4B]" },
};

function nextLabel(stage: EmployerCandidateStage): string {
  if (stage === "new") return "Move to Contacted";
  if (stage === "contacted") return "Move to Interview";
  if (stage === "interview") return "Mark as Hired";
  return "Completed";
}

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
  if (chunks.length === 1) return chunks[0].slice(0, 1).toUpperCase();
  return `${chunks[0].slice(0, 1)}${chunks[chunks.length - 1].slice(0, 1)}`.toUpperCase();
}

function CandidateCard({
  candidate,
  onAdvanceStage,
  onMessage,
  onViewDetails,
  onViewJob,
  processingMessageId,
}: {
  candidate: EmployerCandidateRow & {
    candidateId?: string;
    profilePictureUrl?: string | null;
    hasConversation?: boolean;
    jobId?: string;
    rejected?: boolean;
  };
  onAdvanceStage: (id: string) => void;
  onMessage: (id: string) => void;
  onViewDetails: (candidateId: string) => void;
  onViewJob: (jobId: string) => void;
  processingMessageId?: string | null;
}) {
  const isProcessing = processingMessageId === candidate.id;
  const hasConversation = candidate.hasConversation ?? false;
  const stage = stageUi[candidate.stage];
  const initials = getInitials(candidate.fullName);

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)] overflow-hidden">
      {/* Hover overlay with action buttons */}
      <div className="absolute inset-0 bg-slate-100/20 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-2xl z-10 flex items-center justify-center gap-3">
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onMessage(candidate.id)}
            disabled={isProcessing || hasConversation}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-md transition-colors ${isProcessing || hasConversation
              ? "opacity-50 cursor-not-allowed"
              : "hover:bg-slate-50 cursor-pointer"
              }`}
            aria-label="Message candidate"
          >
            <MessageSquare className="h-4 w-4" />
          </button>
          {!isProcessing && !hasConversation ? (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
              Message
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
            </div>
          ) : null}
        </div>
        <div className="relative group/btn">
          <button
            type="button"
            onClick={() => onAdvanceStage(candidate.id)}
            disabled={candidate.stage === "hired" || isProcessing}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-[#2146f5] shadow-md transition-colors ${candidate.stage === "hired" || isProcessing
              ? "opacity-50 cursor-not-allowed"
              : "hover:bg-blue-50 cursor-pointer"
              }`}
            aria-label={nextLabel(candidate.stage)}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          {!isProcessing && candidate.stage !== "hired" ? (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
              {nextLabel(candidate.stage)}
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
            </div>
          ) : null}
        </div>
        {candidate.candidateId ? (
          <div className="relative group/btn">
            <button
              type="button"
              onClick={() => onViewDetails(candidate.candidateId!)}
              disabled={isProcessing}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-md transition-colors ${isProcessing
                ? "opacity-50 cursor-not-allowed"
                : "hover:bg-slate-50 cursor-pointer"
                }`}
              aria-label="View details"
            >
              <Eye className="h-4 w-4" />
            </button>
            {!isProcessing ? (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
                View Candidate Details
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
              </div>
            ) : null}
          </div>
        ) : null}
        {candidate.jobId ? (
          <div className="relative group/btn">
            <button
              type="button"
              onClick={() => onViewJob(candidate.jobId!)}
              disabled={isProcessing}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-md transition-colors ${isProcessing
                ? "opacity-50 cursor-not-allowed"
                : "hover:bg-slate-50 cursor-pointer"
                }`}
              aria-label="View job posting"
            >
              <FileText className="h-4 w-4" />
            </button>
            {!isProcessing ? (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
                View Job Details
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Stage badge at top right */}
      <div className="flex items-center justify-end mb-3 gap-2">
        {candidate.rejected ? (
          <span className="rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800 flex-shrink-0">
            Rejected
          </span>
        ) : null}
        <span className={`rounded-full px-3 py-1.5 text-xs font-semibold flex-shrink-0 ${stage.className}`}>
          {stage.label}
        </span>
      </div>

      {/* Candidate info */}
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

      {/* Job posting info */}
      <div className="text-sm text-slate-700 mb-3">
        <p className="font-medium truncate">{candidate.postedFor}</p>
      </div>

      {/* Agent type */}
      <div className="flex items-center gap-2 flex-wrap mb-4">
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
          <Phone className="h-3.5 w-3.5 text-slate-500" />
          {AGENT_LABELS[candidate.agentType]}
        </span>
      </div>

      {/* Divider */}
      <div className="border-t border-slate-200 my-4" />

      {/* Last activity */}
      <div className="text-xs text-slate-500 mb-4">
        <p>
          <span className="font-medium">Last activity:</span> {candidate.lastActivity}
        </p>
      </div>

      {/* Match progress bar */}
      <MatchProgressBar match={candidate.fitPercent} />
    </div>
  );
}

export default function EmployerCandidatesGrid({
  candidates,
  loading = false,
  onAdvanceStage,
  onMessage,
  onViewDetails,
  onViewJob,
  processingMessageId,
}: EmployerCandidatesGridProps) {
  if (loading) {
    return (
      <section className="px-6 py-6" dir="ltr">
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
      <section className="px-6 py-6" dir="ltr">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
          <p className="text-lg font-semibold text-slate-900">No candidates found</p>
          <p className="mt-2 text-sm text-slate-600">
            Candidates who apply to your job postings will appear here.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-6" dir="ltr">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {candidates.map((candidate) => (
          <CandidateCard
            key={candidate.id}
            candidate={candidate}
            onAdvanceStage={onAdvanceStage}
            onMessage={onMessage}
            onViewDetails={onViewDetails}
            onViewJob={onViewJob}
            processingMessageId={processingMessageId}
          />
        ))}
      </div>
    </section>
  );
}
