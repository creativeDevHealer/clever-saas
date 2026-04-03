"use client";

import { useTranslations } from "next-intl";

type CandidateMessagesToolbarProps = {
  totalThreads: number;
  unreadCount: number;
};

export default function CandidateMessagesToolbar({
  totalThreads,
  unreadCount,
}: CandidateMessagesToolbarProps) {
  const t = useTranslations("candidateMessages");

  return (
    <section className="space-y-4 px-6 py-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-start gap-4" dir="rtl">
        <div className="text-right">
          <p className="text-lg font-semibold">{t("title", { count: totalThreads })}</p>
          <p className="text-xs text-slate-500">{t("unreadThreads", { count: unreadCount })}</p>
        </div>
      </div>

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-right"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">{t("policyTitle")}</p>
            <p className="text-xs text-slate-600">{t("policyBody")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
