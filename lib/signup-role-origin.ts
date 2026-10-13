/**
 * Remembers which side of the landing page (candidate vs employer) a visitor
 * was on when they started signing up, so the onboarding role picker can
 * preselect it.
 *
 * Stored in a short-lived first-party cookie rather than sessionStorage /
 * localStorage because it has to survive full-page redirects (Google OAuth,
 * email-confirm links) and `clearAllOnboardingStorage()`, and so the server
 * auth callback can read it too.
 */
export type SignupRoleOrigin = "candidate" | "employer";

export const SIGNUP_ROLE_ORIGIN_COOKIE = "clever_signup_role";

const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export function parseSignupRoleOrigin(value: string | null | undefined): SignupRoleOrigin | null {
  return value === "candidate" || value === "employer" ? value : null;
}

export function rememberSignupRoleOrigin(role: SignupRoleOrigin): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${SIGNUP_ROLE_ORIGIN_COOKIE}=${role}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax`;
  } catch {
    /* cookies disabled — onboarding falls back to the ?role= param / default */
  }
}

export function readSignupRoleOrigin(): SignupRoleOrigin | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SIGNUP_ROLE_ORIGIN_COOKIE}=`));
    return parseSignupRoleOrigin(match?.slice(SIGNUP_ROLE_ORIGIN_COOKIE.length + 1));
  } catch {
    return null;
  }
}
