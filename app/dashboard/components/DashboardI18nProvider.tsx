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

const STORAGE_KEY = "clever-dashboard-locale";

export type DashboardLocale = "he" | "en";

const messagesMap = {
  he: messagesHe,
  en: messagesEn,
} as const;

type DashboardI18nContextValue = {
  locale: DashboardLocale;
  setLocale: (locale: DashboardLocale) => void;
};

const DashboardI18nContext = createContext<DashboardI18nContextValue | null>(null);

export function useDashboardLocale() {
  const ctx = useContext(DashboardI18nContext);
  if (!ctx) {
    throw new Error("useDashboardLocale must be used within DashboardI18nProvider");
  }
  return ctx;
}

export function DashboardI18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<DashboardLocale>("he");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as DashboardLocale | null;
      if (stored === "en" || stored === "he") {
        // Sync persisted locale after mount (SSR default is Hebrew).
        // eslint-disable-next-line react-hooks/set-state-in-effect -- read saved language from localStorage
        setLocaleState(stored);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setLocale = useCallback((next: DashboardLocale) => {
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
    <DashboardI18nContext.Provider value={value}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Jerusalem">
        {children}
      </NextIntlClientProvider>
    </DashboardI18nContext.Provider>
  );
}
