"use client";

import type { ReactNode } from "react";

import { OnboardingFilesProvider } from "./OnboardingFilesContext";
import { OnboardingI18nProvider } from "./OnboardingI18nProvider";
import { OnboardingLanguageToggle } from "./OnboardingLanguageToggle";

export function OnboardingProviders({ children }: { children: ReactNode }) {
  return (
    <OnboardingI18nProvider>
      <OnboardingFilesProvider>
        {children}
        <OnboardingLanguageToggle />
      </OnboardingFilesProvider>
    </OnboardingI18nProvider>
  );
}
