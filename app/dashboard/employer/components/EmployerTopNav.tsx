"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowDown2, Notification } from "@/lib/iconsax";
import { useMemo, useState } from "react";

import { clearAllOnboardingStorage } from "@/lib/onboarding-draft";

const tabs = [
  { id: "ads", label: "My Job Postings", href: "/dashboard/employer" },
  { id: "candidates", label: "My Candidates", href: "/dashboard/employer/candidates" },
  { id: "search", label: "Candidate Search", href: "/dashboard/employer/search" },
  { id: "messages", label: "Messages", href: "/dashboard/employer/messages" },
];

export default function EmployerTopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);

  const activeTab = useMemo(() => {
    if (pathname?.startsWith("/dashboard/employer/candidates")) return "candidates";
    if (pathname?.startsWith("/dashboard/employer/search")) return "search";
    if (pathname?.startsWith("/dashboard/employer/messages")) return "messages";
    return "ads";
  }, [pathname]);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    clearAllOnboardingStorage();
    router.replace("/");
    router.refresh();
  };

  return (
    <header className="flex items-center justify-between px-8 py-5">
      <div className="flex items-center gap-8" dir="rtl">
        <span className="text-2xl font-semibold tracking-tight text-white">
          clever<span className="text-[#2146f5]">.</span>
        </span>
        <nav className="flex items-center gap-3 text-sm">
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                className={`rounded-full px-4 py-2 transition ${
                  active
                    ? "bg-white/14 text-white"
                    : "text-white/60 hover:text-white"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="relative flex items-center gap-3">
        <button
          type="button"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
          aria-label="Notifications"
        >
          <Notification className="h-4 w-4" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-pink-500" />
        </button>
        <button
          type="button"
          onClick={() => setProfileOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1.5 text-sm text-white/90"
        >
          Maya Danino
          <ArrowDown2 className={`h-4 w-4 transition ${profileOpen ? "rotate-180" : ""}`} />
        </button>

        {profileOpen ? (
          <div className="absolute left-0 top-12 z-20 w-44 rounded-xl bg-white p-2 text-right text-sm text-slate-700 shadow-[0_20px_50px_rgba(15,23,42,0.2)]">
            <button type="button" className="w-full rounded-lg px-3 py-2 text-right hover:bg-slate-100">
              Edit profile
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="mt-1 w-full rounded-lg px-3 py-2 text-right text-[#ff6b6b] hover:bg-slate-100"
            >
              Sign out
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
