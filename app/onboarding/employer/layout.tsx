import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";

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
  const auth = await requireSession();
  if ("error" in auth) {
    redirect("/");
  }

  const { user } = auth;

  if (user.role === null) {
    return <>{children}</>;
  }

  if (user.role === UserRole.CANDIDATE) {
    if (user.candidate?.onboardingCompleted) {
      redirect("/dashboard/candidate");
    }
    redirect(resolveCandidateOnboardingRoute(user.candidate?.onboardingStep));
  }

  if (user.role !== UserRole.EMPLOYER || !user.employer) {
    redirect("/");
  }

  if (user.employer.onboardingCompleted) {
    redirect("/dashboard/employer");
  }

  return <>{children}</>;
}
