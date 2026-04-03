"use client";

import type { ReactNode } from "react";

import { OnboardingI18nProvider } from "./OnboardingI18nProvider";
import { OnboardingLanguageToggle } from "./OnboardingLanguageToggle";

export function OnboardingProviders({ children }: { children: ReactNode }) {
  return (
    <OnboardingI18nProvider>
      {children}
      <OnboardingLanguageToggle />
    </OnboardingI18nProvider>
  );
}
