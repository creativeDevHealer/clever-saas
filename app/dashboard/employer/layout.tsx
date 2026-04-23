import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { fetchDashboardSession } from "@/lib/session-data";
import { SessionProvider } from "../components/SessionProvider";
import EmployerDashboardShell from "./components/EmployerDashboardShell";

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
  const session = await fetchDashboardSession();
  if (!session) {
    redirect("/");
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

  if (!session.employer.onboardingCompleted) {
    redirect("/onboarding/employer/step-2");
  }

  return (
    <SessionProvider session={session.payload}>
      <EmployerDashboardShell>{children}</EmployerDashboardShell>
    </SessionProvider>
  );
}
