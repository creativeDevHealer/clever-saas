"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function EmployerMessagesToolbar() {
  const router = useRouter();
  const [composerOpen, setComposerOpen] = useState(false);

  return (
    <section className="relative px-6 pb-6 pt-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-end gap-3" dir="rtl">
        <button
          className="rounded-md border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
          type="button"
          onClick={() => router.back()}
        >
          חזור
        </button>
        <div className="relative">
          <button
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            type="button"
            onClick={() => setComposerOpen((prev) => !prev)}
            aria-expanded={composerOpen}
          >
            + יצירת הודעה חדשה
          </button>
          {composerOpen ? (
            <div
              className="absolute right-0 top-12 z-20 w-72 rounded-xl bg-white p-4 text-slate-900 shadow-[0_20px_60px_rgba(15,23,42,0.15)]"
              dir="rtl"
            >
              <p className="text-sm font-semibold">הודעה חדשה</p>
              <input
                className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none"
                placeholder="נמען"
              />
              <textarea
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none"
                rows={3}
                placeholder="תוכן הודעה"
              />
              <button
                className="mt-3 w-full rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white"
                type="button"
                onClick={() => setComposerOpen(false)}
              >
                שליחה
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
