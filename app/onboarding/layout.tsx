import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { fetchOnboardingSession } from "@/lib/session-data";

import { OnboardingProviders } from "./components/OnboardingProviders";
import { SessionProvider } from "../dashboard/components/SessionProvider";

export default async function OnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await fetchOnboardingSession();
  if (!session) {
    redirect("/");
  }

  if (session.role === UserRole.CANDIDATE && session.candidate?.onboardingCompleted) {
    redirect("/dashboard/candidate");
  }

  if (session.role === UserRole.EMPLOYER && session.employer?.onboardingCompleted) {
    redirect("/dashboard/employer");
  }

  return (
    <SessionProvider session={session.payload}>
      <OnboardingProviders>{children}</OnboardingProviders>
    </SessionProvider>
  );
}
