import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";

import { requireSession } from "@/lib/auth";

import AdminNav from "./components/AdminNav";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    redirect("/");
  }
  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminNav adminName={auth.user.fullName} />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
