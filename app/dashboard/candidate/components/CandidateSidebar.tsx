"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  ChevronDown,
  Mail,
  Search,
  User,
  CheckCircle2,
} from "lucide-react";
import { useState } from "react";

const navItems = [
  { id: "search", label: "Matched Jobs", href: "/dashboard/candidate", Icon: Search },
  { id: "jobs", label: "My Applications", href: "/dashboard/candidate/jobs", Icon: Briefcase },
  { id: "messages", label: "Messages", href: "/dashboard/candidate/messages", Icon: Mail },
  { id: "profile", label: "Profile & Criteria", href: "/dashboard/candidate/profile", Icon: User },
];

const profileMenuItems = [
  { id: "profile", label: "Edit profile", tone: "default" as const },
  { id: "logout", label: "Sign out", tone: "danger" as const },
];

export default function CandidateSidebar() {
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <>
      <aside className="hidden md:block w-[230px] border-l border-white/10 bg-[#020617] text-white" dir="rtl">
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-white/10" />
              <div className="text-right">
                <p className="text-sm font-semibold">clever.</p>
                <p className="text-[10px] text-white/60">Candidate Portal</p>
              </div>
            </div>
            <button
              className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white/80 hover:bg-white/10"
              type="button"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-pink-500" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4 text-right">
            {navItems.map(({ id, label, href, Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={id}
                  href={href}
                  className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all ${
                    active
                      ? "bg-white/10 text-white font-semibold"
                      : "text-white/70 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {active ? (
                    <span className="absolute right-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-l-full bg-white" />
                  ) : null}
                  <span className="flex-1">{label}</span>
                  <Icon className="h-5 w-5" />
                </Link>
              );
            })}
          </nav>

          <div className="px-4 pb-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                Requirements
              </p>
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/65">Mandatory criteria</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F8F5] px-2 py-0.5 font-semibold text-[#0f8f7d]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    10/10
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/65">Sales assessment</span>
                  <span className="rounded-full bg-[#E8EEFF] px-2 py-0.5 font-semibold text-[#84A4FF]">
                    Optional
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="relative border-t border-white/10 p-4">
            <button
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/80 transition-all hover:bg-white/5"
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((prev) => !prev)}
            >
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#6aa3ff] to-[#d7e5ff]" />
              <div className="flex-1 text-right">
                <div className="truncate text-white">Maya Danino</div>
                <div className="truncate text-xs text-white/60">maya@clever.co</div>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-white/60 transition-transform ${profileOpen ? "rotate-180" : ""}`}
              />
            </button>

            {profileOpen ? (
              <div
                className="absolute bottom-16 right-4 z-40 w-[200px] overflow-hidden rounded-2xl bg-white py-1 text-right shadow-[0_25px_50px_rgba(15,18,45,0.25)]"
                role="menu"
                dir="rtl"
              >
                {profileMenuItems.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`flex w-full items-center justify-start px-4 py-3 text-sm font-semibold transition-colors ${
                      item.tone === "danger" ? "text-[#ff6b6b]" : "text-slate-700"
                    } ${index === 0 ? "" : "border-t border-slate-100"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      {profileOpen ? (
        <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} />
      ) : null}
    </>
  );
}
