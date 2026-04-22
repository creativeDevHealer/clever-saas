import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";
import { fetchFullSession } from "@/lib/session-data";
import { SessionProvider } from "../components/SessionProvider";

function resolveCandidateOnboardingRoute(step?: number | null) {
  if ((step ?? 2) >= 4) return "/onboarding/candidate/step-4";
  if (step === 3) return "/onboarding/candidate/step-3";
  return "/onboarding/candidate/step-2";
}

export default async function CandidateDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const auth = await requireSession();
  if ("error" in auth) {
    redirect("/");
  }

  const { user } = auth;

  if (user.role === "EMPLOYER") {
    if (user.employer?.onboardingCompleted) {
      redirect("/dashboard/employer");
    }
    redirect("/onboarding/employer/step-2");
  }

  if (user.role !== "CANDIDATE" || !user.candidate) {
    redirect("/");
  }

  if (!user.candidate.onboardingCompleted) {
    redirect(resolveCandidateOnboardingRoute(user.candidate.onboardingStep));
  }

  // Fetch the full session payload server-side and hydrate the context so
  // client descendants (sidebar, dashboard pages, widgets) can read user +
  // candidate profile data without firing their own /api/auth/me requests.
  const session = await fetchFullSession();

  return <SessionProvider session={session}>{children}</SessionProvider>;
}

