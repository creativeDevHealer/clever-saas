import type { ReactNode } from "react";

import { OnboardingProviders } from "./components/OnboardingProviders";
import { OnboardingSessionGate } from "./components/OnboardingSessionGate";

/**
 * Pure pass-through. No `cookies()`, no DB. Auth gating happens at the edge
 * via middleware (`proxy.ts`); session payload + role-based redirects happen
 * client-side via `<OnboardingSessionGate>`. Keeping this layout free of
 * dynamic data means the entire onboarding tree is statically renderable —
 * step navigations don't need to round-trip to Sydney to re-run auth checks.
 */
export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <OnboardingSessionGate>
      <OnboardingProviders>{children}</OnboardingProviders>
    </OnboardingSessionGate>
  );
}
