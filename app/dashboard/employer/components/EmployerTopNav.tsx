"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, ClipboardCheck, FileText, UserRound, X } from "lucide-react";
import { useState } from "react";

const notifications = [
  {
    id: 1,
    title: "יש לך מאץ חדש",
    description:
      "קיבלת מאץ חדש מועמד/ת ישראל ישראל",
    time: "08:45 שעה 23.03.25",
    action: "צפייה בפרופיל",
    type: "match",
  },
  {
    id: 2,
    title: "הצלבות חדשות",
    description:
      "יש לך הצלבות חדשות במשרה דרוש סוכן טלפוני",
    time: "08:45 שעה 23.03.25",
    action: "צפייה בהצלבות",
    type: "cross",
  },
  {
    id: 3,
    title: "סיום תוקף מודעה",
    description:
      "התוקף שלך במודעה דרוש סוכן טלפוני עמד להסתיים",
    time: "08:45 שעה 23.03.25",
    action: "הוספת טוקנים",
    type: "expire",
  },
  {
    id: 4,
    title: "יש לך מאץ חדש",
    description:
      "קיבלת מאץ חדש מועמד/ת ישראל ישראל",
    time: "08:45 שעה 23.03.25",
    action: "צפייה בפרופיל",
    type: "match",
  },
  {
    id: 5,
    title: "הצלבות חדשות",
    description:
      "יש לך הצלבות חדשות במשרה דרוש סוכן טלפוני",
    time: "08:45 שעה 23.03.25",
    action: "צפייה בהצלבות",
    type: "cross",
  },
  {
    id: 6,
    title: "הצלבות חדשות",
    description:
      "יש לך הצלבות חדשות במשרה דרוש סוכן טלפוני",
    time: "08:45 שעה 23.03.25",
    action: "צפייה בהצלבות",
    type: "cross",
  },
  {
    id: 7,
    title: "סיום תוקף מודעה",
    description:
      "התוקף שלך במודעה דרוש סוכן טלפוני עמד להסתיים",
    time: "08:45 שעה 23.03.25",
    action: "הוספת טוקנים",
    type: "expire",
  },
  {
    id: 8,
    title: "יש לך מאץ חדש",
    description:
      "קיבלת מאץ חדש מועמד/ת ישראל ישראל",
    time: "08:45 שעה 23.03.25",
    action: "צפייה בפרופיל",
    type: "match",
  },
  {
    id: 9,
    title: "יש לך מאץ חדש",
    description:
      "קיבלת מאץ חדש מועמד/ת ישראל ישראל",
    time: "08:45 שעה 23.03.25",
    action: "צפייה בפרופיל",
    type: "match",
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
    label: "עריכת פרופיל",
    tone: "default",
  },
  {
    id: "logout",
    label: "התנתקות",
    tone: "danger",
  },
];

export default function EmployerTopNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const isCandidates = pathname?.startsWith("/dashboard/employer/candidates");
  const isSearch = pathname?.startsWith("/dashboard/employer/search");
  const isMessages = pathname?.startsWith("/dashboard/employer/messages");
  const isAds = !isCandidates && !isSearch && !isMessages;

  const closeNotifications = () => setOpen(false);
  const closeProfileMenu = () => setProfileOpen(false);
  const toggleNotifications = () => {
    setProfileOpen(false);
    setOpen((prev) => !prev);
  };
  const toggleProfileMenu = () => {
    setOpen(false);
    setProfileOpen((prev) => !prev);
  };

  return (
    <>
      <header className="flex items-center justify-between px-8 py-5">
        <div className="flex items-center gap-4">
          <div className="relative" dir="rtl">
            <button
              className="flex items-center gap-2"
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={toggleProfileMenu}
            >
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#6aa3ff] to-[#d7e5ff]" />
              <div className="text-right">
                <p className="text-[11px] text-white/60">בוקר טוב</p>
                <p className="text-sm font-semibold">מאיה דנינו</p>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-white/70 transition-transform ${profileOpen ? "rotate-180" : ""}`}
              />
            </button>

            {profileOpen ? (
              <div
                className="absolute left-0 top-full z-40 mt-3 w-60 overflow-hidden rounded-3xl bg-white py-2 text-right shadow-[0_25px_50px_rgba(15,18,45,0.2)]"
                role="menu"
              >
                {profileMenuItems.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`flex w-full items-center justify-start px-6 py-4 text-right text-base font-semibold transition-colors ${
                      item.tone === "danger" ? "text-[#ff6b6b]" : "text-slate-700"
                    } ${index === 0 ? "" : "border-t border-slate-100"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <button
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
            type="button"
            aria-label="Notifications"
            onClick={toggleNotifications}
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-pink-500" />
          </button>

          <div className="h-6 w-px bg-white/15" />

          <div className="flex items-center gap-4 text-sm" dir="rtl">
            <div className="text-right">
              <p className="text-[11px] text-white/60">מודעות</p>
              <p className="font-semibold">24</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-white/60">ימים</p>
              <p className="font-semibold">03</p>
            </div>
          </div>

          <button
            className="rounded-full border border-white/35 px-5 py-2 text-xs font-semibold text-white/90"
            type="button"
          >
            רכישת מודעות
          </button>
        </div>

        <div className="flex items-center gap-10" dir="rtl">
          <span className="text-2xl font-semibold tracking-tight text-white">
            clever<span className="text-[#2146f5]">.</span>
          </span>
          <nav className="flex items-center gap-8 text-sm text-white/55">
            <div className="relative">
              {isAds ? (
                <Link
                  className="rounded-full bg-[#1b1f3a] px-5 py-2 text-white shadow-[0_10px_30px_rgba(10,15,35,0.35)]"
                  href="/dashboard/employer"
                >
                  המודעות שלי
                </Link>
              ) : (
                <Link className="text-white/60 hover:text-white" href="/dashboard/employer">
                  המודעות שלי
                </Link>
              )}
              {isAds ? (
                <span className="absolute left-1/2 top-full h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#1b1f3a]" />
              ) : null}
            </div>
            <div className="relative">
              {isCandidates ? (
                <Link
                  className="rounded-full bg-[#1b1f3a] px-5 py-2 text-white shadow-[0_10px_30px_rgba(10,15,35,0.35)]"
                  href="/dashboard/employer/candidates"
                >
                  המועמדים שלי
                </Link>
              ) : (
                <Link
                  className="text-white/60 hover:text-white"
                  href="/dashboard/employer/candidates"
                >
                  המועמדים שלי
                </Link>
              )}
              {isCandidates ? (
                <span className="absolute left-1/2 top-full h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#1b1f3a]" />
              ) : null}
            </div>
            <div className="relative">
              {isSearch ? (
                <Link
                  className="rounded-full bg-[#1b1f3a] px-5 py-2 text-white shadow-[0_10px_30px_rgba(10,15,35,0.35)]"
                  href="/dashboard/employer/search"
                >
                  חיפוש מועמדים
                </Link>
              ) : (
                <Link
                  className="text-white/60 hover:text-white"
                  href="/dashboard/employer/search"
                >
                  חיפוש מעמדים
                </Link>
              )}
              {isSearch ? (
                <span className="absolute left-1/2 top-full h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#1b1f3a]" />
              ) : null}
            </div>
            <div className="relative">
              {isMessages ? (
                <Link
                  className="rounded-full bg-[#1b1f3a] px-5 py-2 text-white shadow-[0_10px_30px_rgba(10,15,35,0.35)]"
                  href="/dashboard/employer/messages"
                >
                  הודעות
                </Link>
              ) : (
                <Link className="text-white/60 hover:text-white" href="/dashboard/employer/messages">
                  הודעות
                </Link>
              )}
              {isMessages ? (
                <span className="absolute left-1/2 top-full h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#1b1f3a]" />
              ) : null}
            </div>
          </nav>
        </div>
      </header>

      {profileOpen ? (
        <div className="fixed inset-0 z-30" onClick={closeProfileMenu} />
      ) : null}

      {open ? (
        <>
          <div
            className="fixed inset-0 z-40 bg-[#0b0f2d]/60 backdrop-blur-sm"
            onClick={closeNotifications}
          />
          <aside
            className="fixed left-6 top-6 z-50 h-[calc(100vh-48px)] w-[360px] overflow-hidden rounded-3xl bg-white shadow-[0_25px_70px_rgba(10,15,40,0.45)]"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between bg-[#171a3a] px-6 py-4 text-white" dir="rtl">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bell className="h-4 w-4" />
                <span>התראות</span>
              </div>
              <button
                className="flex h-8 w-8 items-center justify-center text-white"
                type="button"
                onClick={closeNotifications}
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
