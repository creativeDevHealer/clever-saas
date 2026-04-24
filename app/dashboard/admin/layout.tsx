import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";

import { requireSession } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    redirect("/");
  }
  return <div className="min-h-screen bg-slate-50">{children}</div>;
}
