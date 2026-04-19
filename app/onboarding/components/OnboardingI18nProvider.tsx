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

const STORAGE_KEY = "clever-onboarding-locale";

export type OnboardingLocale = "he" | "en";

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
  const [messages, setMessages] = useState<AbstractIntlMessages>(messagesHe);
  const localeSwitchGeneration = useRef(0);

  useEffect(() => {
    let cancelled = false;
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as OnboardingLocale | null;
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

  const setLocale = useCallback((next: OnboardingLocale) => {
    const generation = ++localeSwitchGeneration.current;
    try {
      localStorage.setItem(STORAGE_KEY, next);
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
    <OnboardingI18nContext.Provider value={value}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Jerusalem">
        {children}
      </NextIntlClientProvider>
    </OnboardingI18nContext.Provider>
  );
}
