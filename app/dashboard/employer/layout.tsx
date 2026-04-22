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

export default async function EmployerDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const auth = await requireSession();
  if ("error" in auth) {
    redirect("/");
  }

  const { user } = auth;

  if (user.role === "CANDIDATE") {
    if (user.candidate?.onboardingCompleted) {
      redirect("/dashboard/candidate");
    }
    redirect(resolveCandidateOnboardingRoute(user.candidate?.onboardingStep));
  }

  if (user.role !== "EMPLOYER" || !user.employer) {
    redirect("/");
  }

  if (!user.employer.onboardingCompleted) {
    redirect("/onboarding/employer/step-2");
  }

  const session = await fetchFullSession();

  return <SessionProvider session={session}>{children}</SessionProvider>;
}

