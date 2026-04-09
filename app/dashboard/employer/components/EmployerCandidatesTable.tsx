import { MessageSquare, Phone, User } from "lucide-react";
import { useTranslations } from "next-intl";

import { type EmployerAgentType, AGENT_MSG_KEY } from "./ads-types";

export type EmployerCandidateStage = "new" | "contacted" | "interview" | "hired";

export type EmployerCandidateRow = {
  id: string;
  fullName: string;
  targetRole: string;
  postedFor: string;
  fitPercent: number;
  stage: EmployerCandidateStage;
  lastActivity: string;
  agentType: EmployerAgentType;
  rejected?: boolean;
};

type EmployerCandidatesTableProps = {
  rows: EmployerCandidateRow[];
  onAdvanceStage: (id: string) => void;
  onMessage: (id: string) => void;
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

export default function EmployerCandidatesTable({
  rows,
  onAdvanceStage,
  onMessage,
}: EmployerCandidatesTableProps) {
  const tAds = useTranslations("employerAds");

  return (
    <section className="px-6 py-6">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-[0_18px_45px_rgba(15,23,42,0.06)]">
        <table className="w-full min-w-[1040px] text-sm" dir="rtl">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3 text-right font-medium">Candidate</th>
              <th className="px-4 py-3 text-right font-medium">Posting</th>
              <th className="px-4 py-3 text-right font-medium">Agent type</th>
              <th className="px-4 py-3 text-center font-medium">Fit score</th>
              <th className="px-4 py-3 text-center font-medium">Stage</th>
              <th className="px-4 py-3 text-center font-medium">Last activity</th>
              <th className="px-4 py-3 text-center font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const stage = stageUi[row.stage];
              return (
                <tr key={row.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D5DDF7] bg-[#EEF2FF] text-[#2B4BFF]">
                        <User className="h-4 w-4" />
                      </span>
                      <div className="text-right">
                        <p className="font-semibold text-slate-900">{row.fullName}</p>
                        <p className="text-xs text-slate-500">{row.targetRole}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right text-slate-700">{row.postedFor}</td>
                  <td className="px-4 py-4 text-right text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {tAds(AGENT_MSG_KEY[row.agentType])}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className="rounded-full bg-[#CFF9F7] px-3 py-1 text-xs font-semibold text-[#14B8A6]">
                      {row.fitPercent}%
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${stage.className}`}>
                      {stage.label}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center text-xs text-slate-500">
                    {row.lastActivity}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => onMessage(row.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500"
                        aria-label="Message candidate"
                      >
                        <MessageSquare className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdvanceStage(row.id)}
                        disabled={row.stage === "hired"}
                        className="rounded-lg border border-[#2146f5] px-3 py-1.5 text-xs font-semibold text-[#2146f5] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {nextLabel(row.stage)}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
