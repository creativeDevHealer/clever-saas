"use client";

import { useTranslations } from "next-intl";

import { useDashboardLocale } from "./DashboardI18nProvider";

/**
 * Compact segmented HE/EN switch for the dark dashboard sidebar. Sized to sit
 * on one row next to the sidebar's bell + help icon buttons (32px tall).
 */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useDashboardLocale();
  const t = useTranslations("language");

  const option = (value: "he" | "en") =>
    `h-[26px] rounded-md px-2 text-[11px] font-semibold transition-colors cursor-pointer ${
      locale === value ? "bg-white/15 text-white" : "text-white/55 hover:text-white/90"
    }`;

  return (
    <div
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-white/15 bg-white/[0.06] p-0.5 ${className}`}
      role="group"
      aria-label={t("switchAria")}
    >
      <button
        type="button"
        onClick={() => setLocale("he")}
        className={option("he")}
        aria-pressed={locale === "he"}
      >
        {t("he")}
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={option("en")}
        aria-pressed={locale === "en"}
      >
        {t("en")}
      </button>
    </div>
  );
}
