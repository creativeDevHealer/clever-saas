import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { fetchOnboardingSession } from "@/lib/session-data";

function resolveCandidateOnboardingRoute(step?: number | null) {
  if ((step ?? 2) >= 4) return "/onboarding/candidate/step-4";
  if (step === 3) return "/onboarding/candidate/step-3";
  return "/onboarding/candidate/step-2";
}

export default async function EmployerOnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await fetchOnboardingSession();
  if (!session) {
    redirect("/");
  }

  if (session.role === null) {
    return <>{children}</>;
  }

  if (session.role === UserRole.CANDIDATE) {
    if (session.candidate?.onboardingCompleted) {
      redirect("/dashboard/candidate");
    }
    redirect(resolveCandidateOnboardingRoute(session.candidate?.onboardingStep));
  }

  if (session.role !== UserRole.EMPLOYER || !session.employer) {
    redirect("/");
  }

  if (session.employer.onboardingCompleted) {
    redirect("/dashboard/employer");
  }

  return <>{children}</>;
}
