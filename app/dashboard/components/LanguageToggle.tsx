"use client";

import { useTranslations } from "next-intl";

import { useDashboardLocale } from "./DashboardI18nProvider";

export function LanguageToggle() {
  const { locale, setLocale } = useDashboardLocale();
  const t = useTranslations("language");

  return (
    <div
      className="flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-2 py-2"
      role="group"
      aria-label={t("switchAria")}
    >
      <button
        type="button"
        onClick={() => setLocale("he")}
        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          locale === "he" ? "bg-white/15 text-white" : "text-white/55 hover:text-white/90"
        }`}
        aria-pressed={locale === "he"}
      >
        {t("he")}
      </button>
      <span className="text-white/25 select-none" aria-hidden>
        |
      </span>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          locale === "en" ? "bg-white/15 text-white" : "text-white/55 hover:text-white/90"
        }`}
        aria-pressed={locale === "en"}
      >
        {t("en")}
      </button>
    </div>
  );
}
