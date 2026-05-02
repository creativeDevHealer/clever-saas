"use client";

import type { AbstractIntlMessages } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { NextIntlClientProvider } from "next-intl";

import messagesHe from "@/messages/he.json";
import messagesEn from "@/messages/en.json";

const STORAGE_KEY = "clever-onboarding-locale";

export type OnboardingLocale = "he" | "en";

type OnboardingI18nContextValue = {
  locale: OnboardingLocale;
  setLocale: (locale: OnboardingLocale) => void;
};

const OnboardingI18nContext = createContext<OnboardingI18nContextValue | null>(null);

const messagesByLocale: Record<OnboardingLocale, AbstractIntlMessages> = {
  he: messagesHe as AbstractIntlMessages,
  en: messagesEn as AbstractIntlMessages,
};

export function useOnboardingLocale() {
  const ctx = useContext(OnboardingI18nContext);
  if (!ctx) {
    throw new Error("useOnboardingLocale must be used within OnboardingI18nProvider");
  }
  return ctx;
}

export function OnboardingI18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<OnboardingLocale>("he");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as OnboardingLocale | null;
      if (stored === "en") {
        setLocaleState("en");
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setLocale = useCallback((next: OnboardingLocale) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    setLocaleState(next);
  }, []);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <OnboardingI18nContext.Provider value={value}>
      <NextIntlClientProvider locale={locale} messages={messagesByLocale[locale]} timeZone="Asia/Jerusalem">
        {children}
      </NextIntlClientProvider>
    </OnboardingI18nContext.Provider>
  );
}
