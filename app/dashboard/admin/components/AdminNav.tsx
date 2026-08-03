"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Briefcase,
  Building2,
  ClipboardList,
  CreditCard,
  Flag,
  Handshake,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Settings,
  Ticket,
  Users,
} from "lucide-react";

import { clearAllOnboardingStorage } from "@/lib/onboarding-draft";

/**
 * Grouped so the sidebar reads as three jobs — who is on the marketplace,
 * what they pay, and how we operate it — rather than one flat list of
 * twelve links.
 */
const NAV_GROUPS = [
  {
    label: null,
    items: [
      { href: "/dashboard/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    ],
  },
  {
    label: "Marketplace",
    items: [
      { href: "/dashboard/admin/employers", label: "Employers", icon: Building2 },
      { href: "/dashboard/admin/candidates", label: "Candidates", icon: Users },
      { href: "/dashboard/admin/jobs", label: "Jobs", icon: Briefcase },
    ],
  },
  {
    label: "Commercial",
    items: [
      { href: "/dashboard/admin/billing", label: "Billing", icon: CreditCard },
      { href: "/dashboard/admin/coupons", label: "Coupons", icon: Ticket },
      { href: "/dashboard/admin/deals", label: "Custom deals", icon: Handshake },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/dashboard/admin/support", label: "Support", icon: LifeBuoy },
      { href: "/dashboard/admin/reports", label: "Reports", icon: Flag },
      { href: "/dashboard/admin/settings", label: "Settings", icon: Settings },
      { href: "/dashboard/admin/audit", label: "Audit trail", icon: ClipboardList },
    ],
  },
] as const;

export default function AdminNav({ adminName }: { adminName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      clearAllOnboardingStorage();
      router.replace("/");
      router.refresh();
    } catch {
      setSigningOut(false);
    }
  };

  return (
    <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4">
        <p className="text-base font-semibold text-slate-900">Clever Admin</p>
        <p className="truncate text-xs text-slate-500">{adminName}</p>
      </div>
      <nav className="flex-1 overflow-y-auto p-3">
        {NAV_GROUPS.map((group, index) => (
          <div key={group.label ?? "root"} className={index > 0 ? "mt-4" : ""}>
            {group.label ? (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {group.label}
              </p>
            ) : null}
            <div className="space-y-1">
              {group.items.map((item) => {
                const exact = "exact" in item && item.exact;
                const active = exact ? pathname === item.href : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[#EEF1FF] text-slate-900"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-200 p-3">
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
        >
          {signingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden />
          )}
          Sign out
        </button>
      </div>
    </aside>
  );
}
