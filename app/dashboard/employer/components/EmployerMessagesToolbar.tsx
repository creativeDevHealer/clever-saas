"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function EmployerMessagesToolbar() {
  const router = useRouter();
  const [composerOpen, setComposerOpen] = useState(false);

  return (
    <section className="relative px-8 pb-10 pt-6 text-white">
      <div className="flex items-center justify-end" dir="rtl">
        <div className="flex items-center gap-3">
          <button
            className="rounded-full border border-white/35 px-5 py-2 text-xs font-semibold text-white/90"
            type="button"
            onClick={() => router.back()}
          >
            חזור
          </button>
          <div className="relative">
            <button
              className="rounded-full border border-[#4c62ff] px-5 py-2 text-xs font-semibold text-white/90"
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              aria-expanded={composerOpen}
            >
              צור הודעה חדשה +
            </button>
            {composerOpen ? (
              <div
                className="absolute right-0 top-12 z-20 w-72 rounded-2xl bg-white p-4 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                dir="rtl"
              >
                <p className="text-sm font-semibold">הודעה חדשה</p>
                <input
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none"
                  placeholder="נושא"
                />
                <textarea
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none"
                  rows={3}
                  placeholder="תוכן ההודעה"
                />
                <button
                  className="mt-3 w-full rounded-xl bg-[#2146f5] py-2 text-sm font-semibold text-white"
                  type="button"
                  onClick={() => setComposerOpen(false)}
                >
                  שליחה
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
