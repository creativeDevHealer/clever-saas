import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";

export default async function CandidateOnboardingLayout({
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

  if (user.role === UserRole.EMPLOYER) {
    if (user.employer?.onboardingCompleted) {
      redirect("/dashboard/employer");
    }
    redirect("/onboarding/employer/step-2");
  }

  if (user.role !== UserRole.CANDIDATE || !user.candidate) {
    redirect("/");
  }

  if (user.candidate.onboardingCompleted) {
    redirect("/dashboard/candidate");
  }

  return <>{children}</>;
}
