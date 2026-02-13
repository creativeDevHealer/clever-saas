"use client";

import { Bell, ChevronDown } from "lucide-react";

export default function CandidateDashboard() {
  return (
    <div className="min-h-screen bg-[#0c0f26] text-white">
      <header className="border-b border-white/10 bg-gradient-to-r from-[#0d1028] via-[#111337] to-[#0d1028]">
        <div className="flex items-center justify-between px-8 py-5">
          <div className="flex items-center gap-6" dir="rtl">
            <div className="flex items-center gap-3">
              <button
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
                type="button"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-pink-500" />
              </button>
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#6aa3ff] to-[#d7e5ff]" />
                <div className="text-right">
                  <p className="text-xs text-white/60">בוקר טוב</p>
                  <p className="text-sm font-semibold">מאיה דנינו</p>
                </div>
                <ChevronDown className="h-4 w-4 text-white/70" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-8" dir="rtl">
            <span className="text-2xl font-semibold tracking-tight">
              <span className="text-[#2146f5]">.</span>clever
            </span>
            <nav className="flex items-center gap-6 text-sm text-white/70">
              <span className="rounded-full bg-white/10 px-5 py-2 text-white">
                חיפוש משרות
              </span>
              <span>המשרות שלי</span>
              <span>הודעות</span>
              <span>פרופיל</span>
            </nav>
          </div>
        </div>
      </header>

      <main className="px-8 py-10 text-white/60">
        Candidate dashboard content goes here.
      </main>
    </div>
  );
}
