"use client";

import { useLocale, useTranslations } from "next-intl";
import { Briefcase, User, Wallet } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";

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
  profilePictureUrl?: string | null;
};

type EmployerSearchResultsProps = {
  candidates: SearchCandidateCard[];
  onToggleShortlist: (id: string) => void;
  onReport: (id: string) => void;
  onViewProfile: (id: string) => void;
  shortlistUpdatingId?: string | null;
};

export default function EmployerSearchResults({
  candidates,
  onToggleShortlist,
  onReport,
  onViewProfile,
  shortlistUpdatingId,
}: EmployerSearchResultsProps) {
  const t = useTranslations("employerSearch");
  const tAds = useTranslations("employerAds");
  const tCand = useTranslations("employerCandidates");
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();
  const numberLocale = locale === "he" ? "he-IL" : "en-US";

  const formatSalary = (value: number) =>
    new Intl.NumberFormat(numberLocale, {
      style: "currency",
      currency: "ILS",
      maximumFractionDigits: 0,
    }).format(value);

  return (
    <section className="px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {candidates.map((candidate) => {
          const isUpdating = shortlistUpdatingId === candidate.id;
          return (
          <article
            key={candidate.id}
            role="button"
            tabIndex={0}
            onClick={() => onViewProfile(candidate.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onViewProfile(candidate.id);
              }
            }}
            aria-label={tCand("ariaViewProfile")}
            className="flex h-full cursor-pointer flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)] transition hover:border-slate-300 hover:shadow-[0_22px_55px_rgba(15,23,42,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
            dir="rtl"
          >
            <div className="flex items-start justify-between">
              <span
                className={`inline-flex h-8 items-center rounded-full px-3.5 text-sm font-semibold leading-none ${candidate.shortlisted
                  ? "bg-[#E7F8EA] text-[#3B8A4B]"
                  : "bg-[#D7F7F4] text-[#16B8A7]"
                  }`}
              >
                {candidate.shortlisted ? t("shortlisted") : t("activelyLooking")}
              </span>
              {candidate.profilePictureUrl ? (
                <img
                  src={candidate.profilePictureUrl}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-full border border-[#D5DDF7] object-cover"
                  onError={(event) => {
                    (event.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : (
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-[#D5DDF7] bg-[#EEF2FF] text-[#2B4BFF]">
                  <User className="h-7 w-7" />
                </span>
              )}
            </div>

            <div className="mt-3 text-right">
              <p className="text-xl font-semibold leading-7 text-slate-900">{candidate.fullName}</p>
              <p className="mt-1 text-[15px] leading-6 text-slate-500">{candidate.headline}</p>
              <p className="mt-3 text-base leading-7 text-slate-600">{candidate.bio}</p>
            </div>

            <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 text-[15px] leading-6 text-slate-600">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 items-center rounded-full bg-[#E6F8F5] px-3.5 text-sm font-semibold leading-none text-[#0f8f7d]">
                  {t("fitLabel", { percent: candidate.fitPercent })}
                </span>
                <span>{tAds(AGENT_MSG_KEY[candidate.agentType])}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  {t("salaryFrom", { amount: formatSalary(candidate.salaryExpectation) })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  {(() => {
                    const opt = REQUIRED_EXPERIENCE_OPTIONS.find(
                      (o) => o.value === candidate.experienceBracket,
                    );
                    return opt ? tm(opt.i18nKey as never) : candidate.experienceBracket;
                  })()}
                </span>
              </div>
              {candidate.customerTypes.length > 0 ? (
                <div className="flex flex-wrap gap-2 text-slate-500">
                  {candidate.customerTypes.map((value) => (
                    <span
                      key={`${candidate.id}-${value}`}
                      className="inline-flex h-8 items-center rounded-full bg-[#F6F8FC] px-3 text-sm font-semibold leading-none text-slate-700"
                    >
                      {tm(`customerType.${String(value).trim().toLowerCase()}` as never)}
                    </span>
                  ))}
                </div>
              ) : null}
              {candidate.availability ? (
                <div className="text-[15px] text-slate-500">
                  {t("availabilityLabel", {
                    value: tm(
                      `availability.${String(candidate.availability).trim().toLowerCase()}` as never,
                    ),
                  })}
                </div>
              ) : null}
            </div>

            <div className="mt-auto pt-4">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onViewProfile(candidate.id);
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2146f5] px-4 py-2.5 text-[15px] font-semibold text-white transition hover:brightness-110 cursor-pointer"
              >
                {tCand("actionViewCandidateProfile")}
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleShortlist(candidate.id);
                }}
                disabled={isUpdating}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#2146f5] bg-white px-4 py-2.5 text-[15px] font-semibold text-[#2146f5] transition hover:bg-[#EEF1FF] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
              >
                {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {candidate.shortlisted ? t("remove") : t("shortlist")}
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onReport(candidate.id);
                }}
                className="mt-3 text-[15px] font-semibold text-red-500 cursor-pointer"
              >
                {t("reportCandidate")}
              </button>
            </div>
          </article>
          );
        })}
      </div>
    </section>
  );
}
