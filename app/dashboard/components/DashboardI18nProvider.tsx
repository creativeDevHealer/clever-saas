"use client";

import type { AbstractIntlMessages } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { NextIntlClientProvider } from "next-intl";

import messagesHe from "@/messages/he.json";

const STORAGE_KEY = "clever-dashboard-locale";

export type DashboardLocale = "he" | "en";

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
  const [messages, setMessages] = useState<AbstractIntlMessages>(messagesHe);
  const localeSwitchGeneration = useRef(0);

  useEffect(() => {
    let cancelled = false;
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as DashboardLocale | null;
      if (stored === "en") {
        void import("@/messages/en.json").then((mod) => {
          if (cancelled) return;
          setMessages(mod.default as AbstractIntlMessages);
          setLocaleState("en");
        });
      }
    } catch {
      /* ignore */
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocale = useCallback((next: DashboardLocale) => {
    const generation = ++localeSwitchGeneration.current;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    try {
      window.dispatchEvent(new Event("clever-dashboard-locale-changed"));
    } catch {
      /* ignore */
    }
    if (next === "he") {
      setMessages(messagesHe);
      setLocaleState("he");
      return;
    }
    void import("@/messages/en.json").then((mod) => {
      if (generation !== localeSwitchGeneration.current) return;
      setMessages(mod.default as AbstractIntlMessages);
      setLocaleState("en");
    });
  }, []);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <DashboardI18nContext.Provider value={value}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Jerusalem">
        {children}
      </NextIntlClientProvider>
    </DashboardI18nContext.Provider>
  );
}
