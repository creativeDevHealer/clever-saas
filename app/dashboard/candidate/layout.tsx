import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { fetchDashboardSession } from "@/lib/session-data";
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
  // Single DB round-trip replaces the old `requireSession()` +
  // `fetchFullSession()` duo — each used to run its own `prisma.user.findUnique`.
  const session = await fetchDashboardSession();
  if (!session) {
    redirect("/");
  }

  if (session.role === UserRole.EMPLOYER) {
    if (session.employer?.onboardingCompleted) {
      redirect("/dashboard/employer");
    }
    redirect("/onboarding/employer/step-2");
  }

  if (session.role !== UserRole.CANDIDATE || !session.candidate) {
    redirect("/");
  }

  if (!session.candidate.onboardingCompleted) {
    redirect(resolveCandidateOnboardingRoute(session.candidate.onboardingStep));
  }

  return <SessionProvider session={session.payload}>{children}</SessionProvider>;
}
