"use client";

import { useTranslations } from "next-intl";

import { useOnboardingLocale } from "./OnboardingI18nProvider";

export function OnboardingLanguageToggle() {
  const { locale, setLocale } = useOnboardingLocale();
  const t = useTranslations("language");

  return (
    <div
      className="pointer-events-auto fixed top-4 left-4 z-[100] flex items-center justify-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 px-2 py-2 shadow-[0_12px_40px_rgba(15,23,42,0.12)] backdrop-blur-sm sm:top-auto sm:bottom-6 sm:left-6"
      role="group"
      aria-label={t("switchAria")}
    >
      <button
        type="button"
        onClick={() => setLocale("he")}
        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${locale === "he" ? "bg-[#2146f5] text-white" : "text-slate-500 hover:text-slate-800"
          }`}
        aria-pressed={locale === "he"}
      >
        {t("he")}
      </button>
      <span className="text-slate-300 select-none" aria-hidden>
        |
      </span>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${locale === "en" ? "bg-[#2146f5] text-white" : "text-slate-500 hover:text-slate-800"
          }`}
        aria-pressed={locale === "en"}
      >
        {t("en")}
      </button>
    </div>
  );
}
