"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ClipboardCheck,
  FileText,
  LayoutGrid,
  MessageSquare,
  Search,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

const navItems = [
  { id: "ads", label: "My Job Postings", href: "/dashboard/employer", Icon: LayoutGrid },
  {
    id: "candidates",
    label: "My Candidates",
    href: "/dashboard/employer/candidates",
    Icon: Users,
  },
  {
    id: "search",
    label: "Candidate Search",
    href: "/dashboard/employer/search",
    Icon: Search,
  },
  {
    id: "messages",
    label: "Messages",
    href: "/dashboard/employer/messages",
    Icon: MessageSquare,
  },
];

const notifications = [
  {
    id: 1,
    title: "New candidate match",
    description: "A high-fit profile was matched to your live phone sales posting.",
    time: "Today, 08:45",
    action: "View profile",
    type: "match",
  },
  {
    id: 2,
    title: "New cross-match",
    description: "A candidate with 87% fit was found for your current open role.",
    time: "Today, 08:45",
    action: "View matches",
    type: "cross",
  },
  {
    id: 3,
    title: "Posting expires soon",
    description: "One of your published jobs will expire in less than 24 hours.",
    time: "Today, 08:45",
    action: "Purchase postings",
    type: "expire",
  },
];

const iconMap = {
  match: { bg: "#14B8A6", Icon: UserRound },
  cross: { bg: "#3B82F6", Icon: ClipboardCheck },
  expire: { bg: "#F97373", Icon: FileText },
};

const profileMenuItems = [
  {
    id: "profile",
    label: "Edit profile",
    tone: "default" as const,
  },
  {
    id: "logout",
    label: "Sign out",
    tone: "danger" as const,
  },
];

export default function EmployerSidebar() {
  const pathname = usePathname();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const activeRoute = useMemo(() => {
    if (pathname?.startsWith("/dashboard/employer/candidates")) {
      return "candidates";
    }
    if (pathname?.startsWith("/dashboard/employer/search")) {
      return "search";
    }
    if (pathname?.startsWith("/dashboard/employer/messages")) {
      return "messages";
    }
    return "ads";
  }, [pathname]);

  const toggleNotifications = () => {
    setProfileOpen(false);
    setNotificationsOpen((prev) => !prev);
  };

  const toggleProfileMenu = () => {
    setNotificationsOpen(false);
    setProfileOpen((prev) => !prev);
  };

  return (
    <>
      <aside className="hidden w-[240px] border-l border-white/10 bg-[#020617] text-white md:block" dir="rtl">
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-white/10" />
              <div className="text-right">
                <p className="text-sm font-semibold">clever.</p>
                <p className="text-[10px] text-white/60">Employer Portal</p>
              </div>
            </div>
            <button
              className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white/80 hover:bg-white/10"
              type="button"
              aria-label="Notifications"
              onClick={toggleNotifications}
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-pink-500" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4 text-right">
            {navItems.map(({ id, label, href, Icon }) => {
              const active = activeRoute === id;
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

          <div className="border-t border-white/10 px-4 py-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                Posting Rules
              </p>
              <div className="mt-3 space-y-2 text-xs text-white/65">
                <p>• 10 mandatory criteria per posting</p>
                <p>• Payment required before publish</p>
                <p>• Live posting cannot be paused</p>
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 px-4 py-3">
            <div className="flex items-center justify-between text-xs text-white/70">
              <div className="text-right">
                <p className="text-white/60">Live jobs</p>
                <p className="text-sm font-semibold text-white">02</p>
              </div>
              <div className="text-right">
                <p className="text-white/60">Remaining quota</p>
                <p className="text-sm font-semibold text-white">01</p>
              </div>
            </div>
          </div>

          <div className="relative border-t border-white/10 p-4">
            <button
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/80 transition-all hover:bg-white/5"
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={toggleProfileMenu}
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

      {profileOpen ? <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} /> : null}

      {notificationsOpen ? (
        <>
          <div
            className="fixed inset-0 z-40 bg-[#0b0f2d]/60 backdrop-blur-sm"
            onClick={() => setNotificationsOpen(false)}
          />
          <aside className="fixed left-6 top-6 z-50 h-[calc(100vh-48px)] w-[360px] overflow-hidden rounded-3xl bg-white shadow-[0_25px_70px_rgba(10,15,40,0.45)]">
            <div className="flex items-center justify-between bg-[#171a3a] px-6 py-4 text-white" dir="rtl">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bell className="h-4 w-4" />
                <span>Notifications</span>
              </div>
              <button
                className="flex h-8 w-8 items-center justify-center text-white"
                type="button"
                onClick={() => setNotificationsOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="h-[calc(100%-64px)] overflow-y-auto">
              {notifications.map((item) => {
                const { Icon, bg } = iconMap[item.type as keyof typeof iconMap];
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-4 border-b border-slate-100 px-5 py-4"
                    dir="rtl"
                  >
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: bg }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 text-right">
                      <p className="text-[13px] font-semibold text-slate-800">{item.title}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                      <p className="mt-2 text-[11px] text-slate-400">{item.time}</p>
                    </div>
                    <button
                      className="mt-1 min-w-[90px] self-center text-left text-xs font-semibold text-[#2146f5]"
                      type="button"
                    >
                      {item.action}
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        </>
      ) : null}
    </>
  );
}
