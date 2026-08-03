import type { ReactNode } from "react";

import ImpersonationBanner from "@/app/components/ImpersonationBanner";
import { fetchSessionUserByAuthId, getSupabaseUser } from "@/lib/auth";
import { resolveImpersonation } from "@/lib/impersonation";
import { prisma } from "@/lib/prisma";

import { DashboardI18nProvider } from "./components/DashboardI18nProvider";

/**
 * The banner is rendered here rather than inside each dashboard so an
 * impersonating admin sees it on every screen they can reach (PRD §12).
 *
 * It resolves the *real* signed-in user directly rather than going through
 * `requireSession()`, because that returns the impersonated user — which
 * is the identity the banner needs to warn about, not the one it needs to
 * name as the operator.
 */
async function activeImpersonation() {
  const authUser = await getSupabaseUser();
  if (!authUser) return null;

  const realUser = await fetchSessionUserByAuthId(authUser.id);
  if (!realUser) return null;

  const session = await resolveImpersonation(realUser.id, realUser.role);
  if (!session) return null;

  const target = await prisma.user.findUnique({
    where: { id: session.targetUserId },
    select: { fullName: true, email: true },
  });

  return {
    targetName: target?.fullName || target?.email || "user",
    adminName: session.adminName,
  };
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const impersonation = await activeImpersonation();

  return (
    <DashboardI18nProvider>
      {impersonation ? (
        <ImpersonationBanner
          targetName={impersonation.targetName}
          adminName={impersonation.adminName}
        />
      ) : null}
      {children}
    </DashboardI18nProvider>
  );
}
