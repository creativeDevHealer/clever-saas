import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { fetchDashboardSession } from "@/lib/session-data";

import LandingShell from "./landing/components/LandingShell";

function resolveCandidateOnboardingRoute(step?: number | null) {
  if ((step ?? 2) >= 4) return "/onboarding/candidate/step-4";
  if (step === 3) return "/onboarding/candidate/step-3";
  return "/onboarding/candidate/step-2";
}

export default async function Home() {
  const session = await fetchDashboardSession();

  if (session) {
    if (session.role === UserRole.ADMIN) {
      redirect("/dashboard/admin");
    }

    if (session.role === UserRole.CANDIDATE) {
      if (session.candidate?.onboardingCompleted) {
        redirect("/dashboard/candidate");
      }
      redirect(resolveCandidateOnboardingRoute(session.candidate?.onboardingStep));
    }

    if (session.role === UserRole.EMPLOYER) {
      if (session.employer?.onboardingCompleted) {
        redirect("/dashboard/employer");
      }
      redirect("/onboarding/employer/step-2");
    }

    // Role hasn't been picked yet — send the user to the role picker.
    redirect("/onboarding");
  }

  return <LandingShell variant="candidate" />;
}
