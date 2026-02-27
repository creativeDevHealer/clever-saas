"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Search, Smile } from "lucide-react";

import CandidateDashboardShell from "../components/CandidateDashboardShell";

type CandidateThread = {
  id: string;
  employer: string;
  role: string;
  preview: string;
  unread: boolean;
};

type CandidateMessage = {
  id: string;
  from: "candidate" | "employer";
  body: string;
  at: string;
};

export default function CandidateMessagesPage() {
  const [threads, setThreads] = useState<CandidateThread[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<CandidateMessage[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const canSendMessages = true;

  const fetchConversations = useCallback(async () => {
    setThreadsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/conversations", { cache: "no-store" });
      const payload = (await response.json()) as {
        error?: string;
        conversations?: Array<{
          id: string;
          employer: { companyName?: string | null; fullName: string };
          job?: { title: string } | null;
          lastMessage?: { body: string; sender?: { role?: "CANDIDATE" | "EMPLOYER" } } | null;
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.conversations) {
        setError(payload.error ?? "Failed to load conversations.");
        return;
      }

      const mapped = payload.conversations.map((conversation) => ({
        id: conversation.id,
        employer: conversation.employer.companyName || conversation.employer.fullName,
        role: conversation.job?.title ?? "General conversation",
        preview: conversation.lastMessage?.body ?? "No messages yet",
        unread: Boolean(conversation.lastMessage?.sender?.role === "EMPLOYER"),
      }));

      setThreads(mapped);
      setSelectedId((prev) => {
        if (prev && mapped.some((thread) => thread.id === prev)) {
          return prev;
        }
        return mapped[0]?.id ?? "";
      });

      if (mapped.length === 0) {
        setMessages([]);
      }
    } catch {
      setError("Unexpected network error while loading conversations.");
    } finally {
      setThreadsLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    setMessagesLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        error?: string;
        messages?: Array<{
          id: string;
          body: string;
          createdAt: string;
          sender: { role: "CANDIDATE" | "EMPLOYER" };
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.messages) {
        setError(payload.error ?? "Failed to load messages.");
        return;
      }

      const timeFormatter = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      });

      setMessages(
        payload.messages.map((message) => ({
          id: message.id,
          from: message.sender.role === "CANDIDATE" ? "candidate" : "employer",
          body: message.body,
          at: timeFormatter.format(new Date(message.createdAt)),
        })),
      );
    } catch {
      setError("Unexpected network error while loading messages.");
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    void loadMessages(selectedId);
  }, [selectedId, loadMessages]);

  const visibleThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) =>
      `${thread.employer} ${thread.role} ${thread.preview}`.toLowerCase().includes(q),
    );
  }, [threads, search]);

  const selectedThread = visibleThreads.find((thread) => thread.id === selectedId) ?? visibleThreads[0];

  const selectThread = (id: string) => {
    setSelectedId(id);
    setThreads((prev) => prev.map((thread) => (thread.id === id ? { ...thread, unread: false } : thread)));
  };

  const sendMessage = async () => {
    if (!canSendMessages) {
      setError("Messaging is employer-initiated. You can receive updates here.");
      return;
    }
    const body = draft.trim();
    if (!body || !selectedThread) return;

    setError("");

    try {
      const response = await fetch(`/api/conversations/${selectedThread.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to send message.");
        return;
      }

      setDraft("");
      await Promise.all([loadMessages(selectedThread.id), fetchConversations()]);
    } catch {
      setError("Unexpected network error while sending message.");
    }
  };

  return (
    <CandidateDashboardShell>
      <section className="h-full px-6 py-6">
        {error ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        <div className="grid h-full min-h-[560px] gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="flex h-full min-h-[520px] flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
            <div className="border-b border-[#EEF2FF] px-5 py-4">
              <p className="text-sm font-semibold text-slate-800">Messages</p>
              <div className="relative mt-4">
                <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-2 pl-4 pr-10 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                  placeholder="Search threads..."
                />
              </div>
            </div>
            <div className="flex-1 divide-y divide-[#EEF2FF] overflow-y-auto">
              {visibleThreads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => selectThread(thread.id)}
                  className={`w-full px-5 py-4 text-right ${
                    thread.id === selectedThread?.id ? "bg-[#F5F7FF]" : "bg-white"
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-800">{thread.employer}</p>
                  <p className="mt-1 text-xs text-slate-500">{thread.role}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-xs text-slate-400">{thread.preview}</p>
                    {thread.unread ? <span className="h-2 w-2 rounded-full bg-[#ff6b6b]" /> : null}
                  </div>
                </button>
              ))}
              {threadsLoading ? (
                <div className="px-5 py-5 text-center text-xs text-slate-500">
                  Loading threads...
                </div>
              ) : null}
            </div>
          </aside>

          <div className="flex h-full min-h-[520px] flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
            {selectedThread ? (
              <>
                <div className="border-b border-[#EEF2FF] px-5 py-4">
                  <p className="text-sm font-semibold text-slate-800">{selectedThread.employer}</p>
                  <p className="text-xs text-slate-400">{selectedThread.role}</p>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4">
                  <div className="space-y-3">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.from === "candidate" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[65%] rounded-2xl px-4 py-2 text-sm ${
                            message.from === "candidate"
                              ? "bg-[#2146f5] text-white"
                              : "bg-[#D7F7F4] text-[#0f8f7d]"
                          }`}
                        >
                          <p>{message.body}</p>
                          <p className={`mt-1 text-[11px] ${message.from === "candidate" ? "text-white/70" : "text-[#0f8f7d]/70"}`}>
                            {message.at}
                          </p>
                        </div>
                      </div>
                    ))}
                    {messagesLoading ? (
                      <p className="text-center text-xs text-slate-500">Loading messages...</p>
                    ) : null}
                  </div>
                </div>

                <div className="border-t border-[#EEF2FF] px-5 py-4">
                  {canSendMessages ? (
                    <div className="relative">
                      <input
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-3 pl-12 pr-11 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                        placeholder="Write message..."
                      />
                      <button
                        className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#2146f5] text-white"
                        type="button"
                        onClick={sendMessage}
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <Smile className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B7385]" />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#E2E8FF] bg-[#F7F9FF] px-4 py-3 text-sm text-slate-600">
                      Messaging is employer-initiated. You can receive updates here.
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No message thread selected.
              </div>
            )}
          </div>
        </div>
      </section>
    </CandidateDashboardShell>
  );
}
