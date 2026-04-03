"use client";

import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import messagesHe from "@/messages/he.json";

export function LandingI18nProvider({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="he" messages={messagesHe} timeZone="Asia/Jerusalem">
      {children}
    </NextIntlClientProvider>
  );
}
