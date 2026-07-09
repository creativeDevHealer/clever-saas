"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { SessionProvider } from "@/app/dashboard/components/SessionProvider";
import type { FullSessionPayload } from "@/lib/session-data";

/**
 * Replaces the previous server-side `fetchOnboardingSession()` call in the
 * onboarding layouts. By moving session loading to the client, the layout
 * tree above us has no `cookies()` calls — onboarding routes become statically
 * renderable and step navigations skip the server round-trip entirely (the
 * RSC payload can be served from the edge cache instead of from Sydney).
 *
 * Responsibilities:
 *   - Fetch `/api/auth/me` once on mount, store the payload in `SessionProvider`.
 *   - If the user has already completed onboarding for their role, redirect to
 *     the matching dashboard (UX guard — security is enforced by middleware
 *     and by the API routes).
 *   - If the user lands on the wrong role's path (e.g. an EMPLOYER hitting
 *     `/onboarding/candidate/...`), redirect them to the correct role's flow.
 *
 * Auth gating itself is handled by middleware; this component does not need
 * to redirect unauthenticated users.
 */
export function OnboardingSessionGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<FullSessionPayload | null>(null);
  const redirectedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    void fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          // Middleware lets us through on local token validity, but the API
          // route does the full Supabase + DB check. If that disagrees, fall
          // back to the landing page rather than render a half-broken form.
          redirectedRef.current = true;
          router.replace("/");
          return;
        }
        if (!res.ok) return;
        const payload = (await res.json()) as FullSessionPayload | null;
        if (cancelled || !payload) return;
        setSession(payload);
      })
      .catch(() => {
        // Network error — leave session null. The route still renders so
        // the user isn't stuck staring at nothing; on submit, the API routes
        // will reject if their session is genuinely invalid.
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!session || redirectedRef.current) return;

    const role = session.user?.role;
    const candidate = session.candidate as
      | { onboardingCompleted?: boolean; onboardingStep?: number }
      | null;
    const employer = session.employer as { onboardingCompleted?: boolean } | null;

    // Admins have no onboarding flow — never let them sit on /onboarding.
    if (role === "ADMIN") {
      redirectedRef.current = true;
      router.replace("/dashboard/admin");
      return;
    }

    // Already-onboarded users should not be on /onboarding.
    if (role === "CANDIDATE" && candidate?.onboardingCompleted) {
      redirectedRef.current = true;
      router.replace("/dashboard/candidate");
      return;
    }
    if (role === "EMPLOYER" && employer?.onboardingCompleted) {
      redirectedRef.current = true;
      router.replace("/dashboard/employer");
      return;
    }

    // Wrong-role guard: an employer landing on /onboarding/candidate/* (or
    // vice versa) gets bounced to their own flow. The role==null case means
    // the user hasn't picked yet — they belong on /onboarding.
    if (role === "CANDIDATE" && pathname.startsWith("/onboarding/employer")) {
      redirectedRef.current = true;
      router.replace(resolveCandidateOnboardingRoute(candidate?.onboardingStep));
      return;
    }
    if (role === "EMPLOYER" && pathname.startsWith("/onboarding/candidate")) {
      redirectedRef.current = true;
      router.replace("/onboarding/employer/step-2");
      return;
    }
  }, [session, pathname, router]);

  return <SessionProvider session={session}>{children}</SessionProvider>;
}

function resolveCandidateOnboardingRoute(step?: number | null): string {
  if ((step ?? 2) >= 4) return "/onboarding/candidate/step-4";
  if (step === 3) return "/onboarding/candidate/step-3";
  return "/onboarding/candidate/step-2";
}
