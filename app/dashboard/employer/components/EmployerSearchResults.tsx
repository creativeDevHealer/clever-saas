"use client";

import { useLocale, useTranslations } from "next-intl";
import { Briefcase, CircleDollarSign, MessageSquare, User } from "lucide-react";

import { type EmployerAgentType, AGENT_MSG_KEY } from "./ads-types";
import { REQUIRED_EXPERIENCE_OPTIONS } from "@/lib/matching-criteria";

export type SearchCandidateCard = {
  id: string;
  fullName: string;
  headline: string;
  bio: string;
  salaryExpectation: number;
  experienceBracket: string;
  customerTypes: string[];
  availability: string | null;
  agentType: EmployerAgentType;
  fitPercent: number;
  shortlisted: boolean;
  hasConversation?: boolean;
};

type EmployerSearchResultsProps = {
  candidates: SearchCandidateCard[];
  onToggleShortlist: (id: string) => void;
  onMessage: (id: string) => void;
  onReport: (id: string) => void;
};

function optionLabel(options: Array<{ value: string; label: string }>, value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

export default function EmployerSearchResults({
  candidates,
  onToggleShortlist,
  onMessage,
  onReport,
}: EmployerSearchResultsProps) {
  const t = useTranslations("employerSearch");
  const tAds = useTranslations("employerAds");
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();
  const numberLocale = locale === "he" ? "he-IL" : "en-US";

  const formatSalary = (value: number) => value.toLocaleString(numberLocale);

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
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${candidate.shortlisted
                  ? "bg-[#E7F8EA] text-[#3B8A4B]"
                  : "bg-[#D7F7F4] text-[#16B8A7]"
                  }`}
              >
                {candidate.shortlisted ? t("shortlisted") : t("activelyLooking")}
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
                  {t("fitLabel", { percent: candidate.fitPercent })}
                </span>
                <span>{tAds(AGENT_MSG_KEY[candidate.agentType])}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <CircleDollarSign className="h-3.5 w-3.5 text-slate-400" />
                  {t("salaryFrom", { amount: formatSalary(candidate.salaryExpectation) })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                  {optionLabel(REQUIRED_EXPERIENCE_OPTIONS, candidate.experienceBracket)}
                </span>
              </div>
              {candidate.customerTypes.length > 0 ? (
                <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
                  {candidate.customerTypes.map((value) => (
                    <span
                      key={`${candidate.id}-${value}`}
                      className="rounded-full bg-[#F6F8FC] px-3 py-1 font-semibold text-slate-700"
                    >
                      {tm(`customerType.${String(value).trim().toLowerCase()}` as never)}
                    </span>
                  ))}
                </div>
              ) : null}
              {candidate.availability ? (
                <div className="text-slate-500">
                  {t("availabilityLabel", { value: candidate.availability })}
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onMessage(candidate.id)}
                disabled={Boolean(candidate.hasConversation)}
                title={candidate.hasConversation ? t("titleAlreadyMessaged") : t("titleMessageCandidate")}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {candidate.hasConversation ? t("messaged") : t("message")}
              </button>
              <button
                type="button"
                onClick={() => onToggleShortlist(candidate.id)}
                className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#2146f5] px-3 py-2 text-xs font-semibold text-white"
              >
                {candidate.shortlisted ? t("remove") : t("shortlist")}
              </button>
            </div>
            <button
              type="button"
              onClick={() => onReport(candidate.id)}
              className="mt-3 text-xs font-semibold text-red-500"
            >
              {t("reportCandidate")}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
