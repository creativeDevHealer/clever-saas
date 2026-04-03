"use client";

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

import messagesEn from "@/messages/en.json";
import messagesHe from "@/messages/he.json";

const STORAGE_KEY = "clever-onboarding-locale";

export type OnboardingLocale = "he" | "en";

const messagesMap = {
  he: messagesHe,
  en: messagesEn,
} as const;

type OnboardingI18nContextValue = {
  locale: OnboardingLocale;
  setLocale: (locale: OnboardingLocale) => void;
};

const OnboardingI18nContext = createContext<OnboardingI18nContextValue | null>(null);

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
      if (stored === "en" || stored === "he") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage
        setLocaleState(stored);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setLocale = useCallback((next: OnboardingLocale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const messages = useMemo(() => messagesMap[locale], [locale]);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <OnboardingI18nContext.Provider value={value}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Jerusalem">
        {children}
      </NextIntlClientProvider>
    </OnboardingI18nContext.Provider>
  );
}
