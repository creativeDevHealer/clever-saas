import type { ReactNode } from "react";

/**
 * Pass-through. Auth gating is handled by middleware; role + onboarding-status
 * redirects are handled by `<OnboardingSessionGate>` in the parent layout.
 * Intentionally has no `cookies()` / DB calls so this segment stays static.
 */
export default function CandidateOnboardingLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
