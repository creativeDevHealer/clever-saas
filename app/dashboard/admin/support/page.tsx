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
  tag: string | null;
  closedAt: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  unread: number;
  lastMessage: {
    body: string;
    fromOperator: boolean;
    createdAt: string;
  } | null;
};

const TAG_OPTIONS = [
  { value: "", label: "Untagged" },
  { value: "BILLING", label: "Billing" },
  { value: "MATCHING", label: "Matching" },
  { value: "BUG", label: "Bug" },
  { value: "ONBOARDING", label: "Onboarding" },
  { value: "OTHER", label: "Other" },
];

export default function AdminSupportPage() {
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // §9.2 filters.
  const [q, setQ] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [userType, setUserType] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [state, setState] = useState("OPEN");

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (unreadOnly) params.set("unread", "yes");
      if (userType) params.set("userType", userType);
      if (tagFilter) params.set("tag", tagFilter);
      if (state) params.set("state", state);
      const res = await fetch(`/api/admin/support/threads?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as { threads: ThreadRow[] };
      setThreads(data.threads);
      setSelectedId((current) =>
        current && data.threads.some((t) => t.id === current)
          ? current
          : (data.threads[0]?.id ?? null),
      );
    } finally {
      setLoading(false);
    }
  }, [q, unreadOnly, userType, tagFilter, state]);

  /** Tag or close the selected conversation (PRD §9.2, §9.3). */
  const patchThread = async (threadId: string, body: Record<string, unknown>) => {
    await fetch(`/api/admin/support/threads/${threadId}/tag`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    await load();
  };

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
        <header className="space-y-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Support inbox</h1>
            <p className="text-xs text-slate-500">Clever Support conversations</p>
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email or message…"
            className="h-8 w-full rounded-lg border border-slate-300 px-2 text-xs outline-none focus:border-slate-500"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 px-1.5 text-xs outline-none focus:border-slate-500"
            >
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
              <option value="">All</option>
            </select>
            <select
              value={userType}
              onChange={(e) => setUserType(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 px-1.5 text-xs outline-none focus:border-slate-500"
            >
              <option value="">All users</option>
              <option value="EMPLOYER">Employers</option>
              <option value="CANDIDATE">Candidates</option>
            </select>
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 px-1.5 text-xs outline-none focus:border-slate-500"
            >
              <option value="">All tags</option>
              {TAG_OPTIONS.filter((o) => o.value).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <label className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 px-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
              />
              Unread only
            </label>
          </div>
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
                      <span className="mt-1 flex flex-wrap gap-1">
                        {t.user?.role ? (
                          <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                            {t.user.role}
                          </span>
                        ) : null}
                        {t.tag ? (
                          <span className="inline-block rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700">
                            {t.tag}
                          </span>
                        ) : null}
                        {t.closedAt ? (
                          <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Closed
                          </span>
                        ) : null}
                      </span>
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

      <main className="flex flex-1 flex-col">
        {selected ? (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-5 py-2">
              <span className="text-xs font-medium text-slate-500">Tag</span>
              <select
                value={selected.tag ?? ""}
                onChange={(e) =>
                  void patchThread(selected.id, { tag: e.target.value || null })
                }
                className="h-8 rounded-lg border border-slate-300 px-2 text-xs outline-none focus:border-slate-500"
              >
                {TAG_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  void patchThread(selected.id, { closed: !selected.closedAt })
                }
                className="h-8 rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                {selected.closedAt ? "Reopen conversation" : "Close conversation"}
              </button>
              {selected.user?.role === "EMPLOYER" || selected.user?.role === "CANDIDATE" ? (
                <a
                  href={`/dashboard/admin/${
                    selected.user.role === "EMPLOYER" ? "employers" : "candidates"
                  }/${selected.userId}`}
                  className="ml-auto text-xs font-medium text-slate-600 underline-offset-2 hover:underline"
                >
                  Open {selected.user.role.toLowerCase()} profile
                </a>
              ) : null}
            </div>
            <div className="flex-1 overflow-hidden">
              <SupportChat
                key={selected.id}
                mode="operator"
                threadId={selected.id}
                operatorUserName={selected.user?.fullName ?? undefined}
              />
            </div>
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            Select a thread to start replying.
          </div>
        )}
      </main>
    </div>
  );
}
