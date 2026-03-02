import { Eye, MessageSquare, Phone, User } from "lucide-react";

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

function CandidateCard({
  candidate,
  onAdvanceStage,
  onMessage,
  onViewDetails,
}: {
  candidate: EmployerCandidateRow & { candidateId?: string };
  onAdvanceStage: (id: string) => void;
  onMessage: (id: string) => void;
  onViewDetails: (candidateId: string) => void;
}) {
  const stage = stageUi[candidate.stage];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.1)]">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-[#D5DDF7] bg-[#EEF2FF] text-[#2B4BFF]">
            <User className="h-5 w-5" />
          </span>
          <div className="flex-1 min-w-0 text-right">
            <p className="font-semibold text-slate-900 truncate">{candidate.fullName}</p>
            <p className="text-xs text-slate-500 truncate">{candidate.targetRole}</p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ml-2 flex-shrink-0 ${stage.className}`}>
          {stage.label}
        </span>
      </div>

      <div className="space-y-3 mb-4">
        <div className="text-sm text-slate-700">
          <p className="font-medium truncate">{candidate.postedFor}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
            <Phone className="h-3.5 w-3.5 text-slate-500" />
            {AGENT_LABELS[candidate.agentType]}
          </span>
          <span className="rounded-full bg-[#CFF9F7] px-3 py-1 text-xs font-semibold text-[#14B8A6]">
            {candidate.fitPercent}%
          </span>
        </div>
        <div className="text-xs text-slate-500">
          <p>
            <span className="font-medium">Last activity:</span> {candidate.lastActivity}
          </p>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onMessage(candidate.id)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
            aria-label="Message candidate"
          >
            <MessageSquare className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onAdvanceStage(candidate.id)}
            disabled={candidate.stage === "hired"}
            className="rounded-lg border border-[#2146f5] px-3 py-1.5 text-xs font-semibold text-[#2146f5] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {nextLabel(candidate.stage)}
          </button>
        </div>
        {candidate.candidateId ? (
          <button
            type="button"
            onClick={() => onViewDetails(candidate.candidateId!)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="inline h-3.5 w-3.5 mr-1.5" />
            View Details
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default function EmployerCandidatesGrid({
  candidates,
  loading = false,
  onAdvanceStage,
  onMessage,
  onViewDetails,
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
          />
        ))}
      </div>
    </section>
  );
}
