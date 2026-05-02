import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { fetchOnboardingSession } from "@/lib/session-data";

export default async function CandidateOnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Shares the cached result of the outer onboarding layout's fetch thanks
  // to react.cache — no second DB round trip.
  const session = await fetchOnboardingSession();
  if (!session) {
    redirect("/");
  }

  if (session.role === null) {
    return <>{children}</>;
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

  if (session.candidate.onboardingCompleted) {
    redirect("/dashboard/candidate");
  }

  return <>{children}</>;
}
