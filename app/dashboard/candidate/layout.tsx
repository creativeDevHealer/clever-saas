import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";

function resolveCandidateOnboardingRoute(step?: number | null) {
  if ((step ?? 2) >= 5) return "/onboarding/candidate/step-5";
  if (step === 4) return "/onboarding/candidate/step-4";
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

  return <>{children}</>;
}

