import { Briefcase, CircleDollarSign, MessageSquare, User } from "lucide-react";

import { type EmployerAgentType, AGENT_LABELS } from "./ads-types";

export type SearchCandidateCard = {
  id: string;
  fullName: string;
  headline: string;
  bio: string;
  salaryExpectation: number;
  yearsExperience: number;
  availability: "immediate" | "week" | "month";
  agentType: EmployerAgentType;
  fitPercent: number;
  shortlisted: boolean;
};

type EmployerSearchResultsProps = {
  candidates: SearchCandidateCard[];
  onToggleShortlist: (id: string) => void;
  onMessage: (id: string) => void;
};

const availabilityLabel: Record<SearchCandidateCard["availability"], string> = {
  immediate: "Immediate",
  week: "Within 1 week",
  month: "Within 1 month",
};

function formatSalary(value: number) {
  return value.toLocaleString("en-US");
}

export default function EmployerSearchResults({
  candidates,
  onToggleShortlist,
  onMessage,
}: EmployerSearchResultsProps) {
  return (
    <section className="px-6 py-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {candidates.map((candidate) => (
          <article
            key={candidate.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)]"
            dir="rtl"
          >
            <div className="flex items-start justify-between">
              <button
                type="button"
                onClick={() => onToggleShortlist(candidate.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  candidate.shortlisted
                    ? "bg-[#E7F8EA] text-[#3B8A4B]"
                    : "bg-[#D7F7F4] text-[#16B8A7]"
                }`}
              >
                {candidate.shortlisted ? "Shortlisted" : "Actively looking"}
              </button>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D5DDF7] bg-[#EEF2FF] text-[#2B4BFF]">
                <User className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-3 text-right">
              <p className="text-base font-semibold text-slate-900">{candidate.fullName}</p>
              <p className="mt-1 text-xs text-slate-500">{candidate.headline}</p>
              <p className="mt-3 text-sm leading-6 text-slate-600">{candidate.bio}</p>
            </div>

            <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#E6F8F5] px-3 py-1 font-semibold text-[#0f8f7d]">
                  Fit: {candidate.fitPercent}%
                </span>
                <span>{AGENT_LABELS[candidate.agentType]}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <CircleDollarSign className="h-3.5 w-3.5 text-slate-400" />
                  From {formatSalary(candidate.salaryExpectation)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                  {candidate.yearsExperience}+ years
                </span>
              </div>
              <div className="text-slate-500">
                Availability: {availabilityLabel[candidate.availability]}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onMessage(candidate.id)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Message
              </button>
              <button
                type="button"
                onClick={() => onToggleShortlist(candidate.id)}
                className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#2146f5] px-3 py-2 text-xs font-semibold text-white"
              >
                {candidate.shortlisted ? "Remove" : "Shortlist"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
