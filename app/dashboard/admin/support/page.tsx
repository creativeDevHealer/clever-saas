"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { getSupabaseClient } from "@/lib/supabase-client";

import SupportChat from "../../components/SupportChat";

type ThreadRow = {
  id: string;
  userId: string;
  user: { id: string; fullName: string; email: string; role: string | null } | null;
  lastMessageAt: string | null;
  createdAt: string;
  unread: number;
  lastMessage: {
    body: string;
    fromOperator: boolean;
    createdAt: string;
  } | null;
};

export default function AdminSupportPage() {
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/support/threads", { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as { threads: ThreadRow[] };
      setThreads(data.threads);
      if (!selectedId && data.threads.length > 0) {
        setSelectedId(data.threads[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    let channel: RealtimeChannel | null = null;
    channel = supabase
      .channel("admin-support-messages")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "SupportMessage",
        },
        () => {
          void load();
        },
      )
      .subscribe();
    return () => {
      if (channel) void supabase.removeChannel(channel);
    };
  }, [load]);

  const selected = threads.find((t) => t.id === selectedId) ?? null;
  const dateFormatter = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  });

  return (
    <div className="flex h-screen w-full">
      <aside className="flex w-[320px] shrink-0 flex-col border-r border-slate-200 bg-white">
        <header className="border-b border-slate-200 px-5 py-4">
          <h1 className="text-base font-semibold text-slate-900">Support inbox</h1>
          <p className="text-xs text-slate-500">Clever Support conversations</p>
        </header>
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : threads.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No support threads yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {threads.map((t) => {
                const active = t.id === selectedId;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full px-5 py-4 text-left transition cursor-pointer ${
                        active ? "bg-[#EEF1FF]" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {t.user?.fullName ?? "User"}
                        </p>
                        {t.unread > 0 ? (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-semibold text-white">
                            {t.unread}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-slate-500">{t.user?.email ?? ""}</p>
                      {t.user?.role ? (
                        <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                          {t.user.role}
                        </span>
                      ) : null}
                      {t.lastMessage ? (
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {t.lastMessage.fromOperator ? "↪ " : ""}
                          {t.lastMessage.body || "(attachment)"}
                        </p>
                      ) : null}
                      {t.lastMessageAt ? (
                        <p className="mt-1 text-[10px] text-slate-400">
                          {dateFormatter.format(new Date(t.lastMessageAt))}
                        </p>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      <main className="flex-1">
        {selected ? (
          <SupportChat
            key={selected.id}
            mode="operator"
            threadId={selected.id}
            operatorUserName={selected.user?.fullName ?? undefined}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            Select a thread to start replying.
          </div>
        )}
      </main>
    </div>
  );
}
