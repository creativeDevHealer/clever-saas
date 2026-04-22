import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";
import { fetchFullSession } from "@/lib/session-data";

import { OnboardingProviders } from "./components/OnboardingProviders";
import { SessionProvider } from "../dashboard/components/SessionProvider";

export default async function OnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  const auth = await requireSession();
  if ("error" in auth) {
    redirect("/");
  }

  const { user } = auth;

  if (user.role === UserRole.CANDIDATE && user.candidate?.onboardingCompleted) {
    redirect("/dashboard/candidate");
  }

  if (user.role === UserRole.EMPLOYER && user.employer?.onboardingCompleted) {
    redirect("/dashboard/employer");
  }

  const session = await fetchFullSession();

  return (
    <SessionProvider session={session}>
      <OnboardingProviders>{children}</OnboardingProviders>
    </SessionProvider>
  );
}

