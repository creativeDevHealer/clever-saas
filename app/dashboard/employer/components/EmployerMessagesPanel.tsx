import { ArrowLeft, MoreHorizontal, Plus, Search, Smile, Star } from "lucide-react";

const threads = [
  {
    id: 1,
    name: "יוחם ישראלי",
    preview: "זהו טקסט כללי לדוגמה...",
    date: "80/10/25",
    unread: true,
  },
  {
    id: 2,
    name: "יוחם ישראלי",
    preview: "זהו טקסט כללי לדוגמה...",
    date: "80/10/25",
    unread: true,
  },
  {
    id: 3,
    name: "יוחם ישראלי",
    preview: "זהו טקסט כללי לדוגמה...",
    date: "80/10/25",
    unread: true,
  },
  {
    id: 4,
    name: "יוחם ישראלי",
    preview: "זהו טקסט כללי לדוגמה...",
    date: "80/10/25",
    unread: true,
  },
  {
    id: 5,
    name: "יוחם ישראלי",
    preview: "זהו טקסט כללי לדוגמה...",
    date: "80/10/25",
    unread: false,
  },
  {
    id: 6,
    name: "יוחם ישראלי",
    preview: "זהו טקסט כללי לדוגמה...",
    date: "80/10/25",
    unread: false,
  },
  {
    id: 7,
    name: "יוחם ישראלי",
    preview: "זהו טקסט כללי לדוגמה...",
    date: "80/10/25",
    unread: false,
  },
];

export default function EmployerMessagesPanel() {
  return (
    <section className="h-full px-8 py-8">
      <div className="grid h-full gap-6 lg:grid-cols-[1fr_320px]" dir="ltr">
        <div className="flex h-full min-h-[520px] flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between border-b border-[#EEF2FF] px-5 py-4">
            <div className="flex items-center gap-3">
              <button
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8FF] text-slate-500"
                type="button"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              <button
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8FF] text-slate-500"
                type="button"
              >
                <Star className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3" dir="rtl">
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-800">יוחם ישראלי</p>
                <p className="text-xs text-slate-400">סוכן טלפוני</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff]" />
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center">
            <div className="rounded-full bg-[#D7F7F4] px-5 py-2 text-xs font-semibold text-[#16B8A7]">
              יש לכם מלאי קיים? ניתן לשיחה מהירה
            </div>
          </div>

          <div className="border-t border-[#EEF2FF] px-5 py-4">
            <div className="flex items-center gap-3">
              <button
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[#2B4BFF] text-white shadow-[0_12px_24px_rgba(43,75,255,0.35)]"
                type="button"
              >
                <Plus className="h-7 w-7" />
              </button>
              <div className="relative flex-1">
                <input
                  className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] px-12 py-3 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                  placeholder="הקליד/י את ההודעה כאן..."
                  dir="rtl"
                />
                <button
                  className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#2B4BFF] shadow-[0_8px_20px_rgba(15,23,42,0.12)]"
                  type="button"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <Smile className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B7385]" />
              </div>
            </div>
          </div>
        </div>

        <aside className="flex h-full min-h-[520px] flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
          <div className="border-b border-[#EEF2FF] px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-800">120 הודעות</p>
            </div>
            <div className="relative mt-4">
              <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-2 pr-10 pl-4 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                placeholder="חיפוש הודעות..."
                dir="rtl"
              />
            </div>
            <div className="mt-4 flex items-center gap-4 text-xs text-slate-400">
              <span className="font-semibold text-[#2B4BFF]">הכל</span>
              <span>הודעות</span>
              <span>הודעות מועמדים</span>
            </div>
          </div>

          <div className="flex-1 divide-y divide-[#EEF2FF] overflow-auto">
            {threads.map((thread, index) => (
              <div
                key={thread.id}
                className={`flex items-start justify-between gap-3 px-5 py-4 ${
                  index === 0 ? "bg-[#F5F7FF]" : ""
                }`}
              >
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-800">{thread.name}</p>
                  <p className="mt-1 text-xs text-slate-400">{thread.preview}</p>
                  <p className="mt-2 text-[11px] text-slate-400">{thread.date}</p>
                </div>
                <div className="flex items-center gap-2">
                  {thread.unread ? (
                    <span className="mt-2 h-2 w-2 rounded-full bg-[#ff6b6b]" />
                  ) : null}
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff]" />
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
