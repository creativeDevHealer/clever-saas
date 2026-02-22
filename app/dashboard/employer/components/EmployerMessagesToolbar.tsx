"use client";

import { Bell, Plus } from "lucide-react";

type MessagesView = "all" | "unread" | "candidate_updates";

type EmployerMessagesToolbarProps = {
  totalThreads: number;
  unreadCount: number;
  activeView: MessagesView;
  onViewChange: (view: MessagesView) => void;
  onCompose: () => void;
  onMarkAllRead: () => void;
};

export default function EmployerMessagesToolbar({
  totalThreads,
  unreadCount,
  activeView,
  onViewChange,
  onCompose,
  onMarkAllRead,
}: EmployerMessagesToolbarProps) {
  const tabs: Array<{ id: MessagesView; label: string }> = [
    { id: "all", label: "All threads" },
    { id: "unread", label: "Unread" },
    { id: "candidate_updates", label: "Candidate updates" },
  ];

  return (
    <section className="space-y-4 px-6 py-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-end gap-2" dir="rtl">
        {tabs.map((tab) => {
          const active = tab.id === activeView;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onViewChange(tab.id)}
              className={`rounded-full border px-3 py-2 text-xs font-medium transition ${
                active
                  ? "border-[#1c3ed6] bg-[#1c3ed6] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              aria-pressed={active}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4" dir="rtl">
        <div className="text-right">
          <p className="text-lg font-semibold">Messages ({totalThreads})</p>
          <p className="text-xs text-slate-500">Unread threads: {unreadCount}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
          >
            <Bell className="h-4 w-4" />
            Mark all as read
          </button>
          <button
            type="button"
            onClick={onCompose}
            className="inline-flex items-center gap-1 rounded-xl bg-[#2146f5] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            New message
          </button>
        </div>
      </div>

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-right"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Conversation policy</p>
            <p className="text-xs text-slate-600">
              Keep all recruitment communication in-platform for complete activity history.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold text-slate-700">
              Active view: {tabs.find((tab) => tab.id === activeView)?.label}
            </span>
            <span className="rounded-full bg-[#E6F8F5] px-3 py-1 font-semibold text-[#0f8f7d]">
              Unread: {unreadCount}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
