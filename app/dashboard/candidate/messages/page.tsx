"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Search, Smile } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

import CandidateDashboardShell from "../components/CandidateDashboardShell";
import CandidateMessagesToolbar from "../components/CandidateMessagesToolbar";

type CandidateThread = {
  id: string;
  employer: string;
  role: string;
  preview: string;
  unread: boolean;
  updatedAt: string;
};

type CandidateMessage = {
  id: string;
  from: "candidate" | "employer";
  body: string;
  at: string;
};

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  if (chunks.length === 1) return chunks[0].slice(0, 1).toUpperCase();
  return `${chunks[0].slice(0, 1)}${chunks[chunks.length - 1].slice(0, 1)}`.toUpperCase();
}

export default function CandidateMessagesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [threads, setThreads] = useState<CandidateThread[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<CandidateMessage[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [userInitials, setUserInitials] = useState("U");
  const canSendMessages = true;
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    void (async () => {
      const meResponse = await fetch("/api/auth/me", { cache: "no-store" });
      if (meResponse.ok) {
        const mePayload = (await meResponse.json()) as {
          user?: { fullName?: string };
        };
        if (mePayload.user?.fullName) {
          setUserInitials(getInitials(mePayload.user.fullName));
        }
      }
    })();
  }, []);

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
          updatedAt: string;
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

      const formatter = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      const mapped = payload.conversations.map((conversation) => ({
        id: conversation.id,
        employer: conversation.employer.companyName || conversation.employer.fullName,
        role: conversation.job?.title ?? "General conversation",
        preview: conversation.lastMessage?.body ?? "No messages yet",
        unread: Boolean(conversation.lastMessage?.sender?.role === "EMPLOYER"),
        updatedAt: formatter.format(new Date(conversation.updatedAt)),
      }));

      setThreads(mapped);

      // Check URL for conversation ID on initial load
      const conversationIdFromUrl = new URLSearchParams(window.location.search).get("conversation");
      if (conversationIdFromUrl && mapped.some((thread) => thread.id === conversationIdFromUrl)) {
        setSelectedId(conversationIdFromUrl);
      } else {
        const firstId = mapped[0]?.id ?? "";
        if (firstId && !conversationIdFromUrl) {
          router.replace(`/dashboard/candidate/messages?conversation=${firstId}`, { scroll: false });
        }
        if (firstId) {
          setSelectedId(firstId);
        }
      }
      if (mapped.length === 0) {
        setMessages([]);
      }
    } catch {
      setError("Unexpected network error while loading conversations.");
    } finally {
      setThreadsLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string, showLoading = true) => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    if (showLoading) {
      setMessagesLoading(true);
    }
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
      if (showLoading) {
        setMessagesLoading(false);
      }
    }
  }, []);

  // Load threads only once on initial mount
  useEffect(() => {
    void fetchConversations();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      if (channelRef.current) {
        const supabase = getSupabaseClient();
        void supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      return;
    }

    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`messages:${selectedId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "Message",
          filter: `conversationId=eq.${selectedId}`,
        },
        () => {
          void loadMessages(selectedId, false);
        },
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [selectedId, loadMessages]);

  useEffect(() => {
    if (selectedId) {
      void loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  // Sync URL when conversation ID from URL changes
  useEffect(() => {
    const conversationIdFromUrl = searchParams.get("conversation");
    if (conversationIdFromUrl && conversationIdFromUrl !== selectedId) {
      setSelectedId(conversationIdFromUrl);
    }
  }, [searchParams, selectedId]);

  const visibleThreads = useMemo(() => {

    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) =>
      `${thread.employer} ${thread.role} ${thread.preview}`.toLowerCase().includes(q),
    );
  }, [threads, search]);

  const unreadCount = useMemo(
    () => threads.filter((thread) => thread.unread).length,
    [threads],
  );

  const selectedThread = visibleThreads.find((thread) => thread.id === selectedId) ?? visibleThreads[0];

  const selectThread = (id: string) => {
    setSelectedId(id);
    setThreads((prev) => prev.map((thread) => (thread.id === id ? { ...thread, unread: false } : thread)));
  };

  const sendMessage = async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    if (!canSendMessages) {
      setError("Messaging is employer-initiated. You can receive updates here.");
      return;
    }
    const body = draft.trim();
    if (!body || !selectedThread) return;

    setError("");

    const tempId = `temp-${Date.now()}`;
    const timeFormatter = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });

    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        from: "candidate" as const,
        body: body,
        at: timeFormatter.format(new Date()),
      },
    ]);

    const originalDraft = body;
    setDraft("");

    try {
      const response = await fetch(`/api/conversations/${selectedThread.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const payload = (await response.json()) as { error?: string; message?: { id: string } };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to send message.");
        setMessages((prev) => prev.filter((msg) => msg.id !== tempId));
        setDraft(originalDraft);
        return;
      }

      if (payload.message) {
        setMessages((prev) =>
          prev.map((msg) => (msg.id === tempId ? { ...msg, id: payload.message!.id } : msg)),
        );
      }
    } catch {
      setError("Unexpected network error while sending message.");
      setMessages((prev) => prev.filter((msg) => msg.id !== tempId));
      setDraft(originalDraft);
    }
  };

  return (
    <CandidateDashboardShell
      toolbar={
        <CandidateMessagesToolbar
          totalThreads={threads.length}
          unreadCount={unreadCount}
        />
      }
    >
      {error ? (
        <div className="px-6 pt-6">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        </div>
      ) : null}

      <section className="flex h-full flex-col overflow-hidden px-6 py-6">
        <div className="grid flex-1 min-h-0 gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="flex min-h-0 flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
            <div className="border-b border-[#EEF2FF] px-5 py-4">
              <p className="text-sm font-semibold text-slate-800">Threads {visibleThreads.length}</p>
              <div className="relative mt-4">
                <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-2 pl-4 pr-10 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                  placeholder="...Search messages"
                />
              </div>
            </div>
            <div className="flex-1 divide-y divide-[#EEF2FF] overflow-y-auto">
              {threadsLoading ? (
                <>
                  {[...Array(3)].map((_, index) => (
                    <div key={`thread-skeleton-${index}`} className="flex w-full items-start justify-between gap-3 px-5 py-4 text-right">
                      <div className="flex-1 min-w-0">
                        <div className="h-4 w-32 bg-slate-200 rounded animate-pulse mb-2" />
                        <div className="h-3 w-full bg-slate-200 rounded animate-pulse mb-2" />
                        <div className="h-3 w-20 bg-slate-200 rounded animate-pulse" />
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className="h-9 w-9 rounded-full bg-slate-200 animate-pulse" />
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                visibleThreads.map((thread) => (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => selectThread(thread.id)}
                    className={`flex w-full items-start justify-between gap-3 px-5 py-4 text-right ${thread.id === selectedThread?.id ? "bg-[#F5F7FF]" : "bg-white"
                      }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">{thread.employer}</p>
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">{thread.preview}</p>
                      <p className="mt-2 text-[11px] text-slate-400">{thread.updatedAt}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {thread.unread ? <span className="mt-1 h-2 w-2 rounded-full bg-[#ff6b6b]" /> : null}
                      <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff]" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>
          <div className="flex min-h-0 flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
            {selectedThread ? (
              <>
                <div className="flex items-center gap-3 border-b border-[#EEF2FF] px-5 py-4">
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff]" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{selectedThread.employer}</p>
                    <p className="text-xs text-slate-400">{selectedThread.role}</p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4">
                  <div className="space-y-3">
                    {messagesLoading ? (
                      <>
                        {[...Array(4)].map((_, index) => (
                          <div
                            key={`message-skeleton-${index}`}
                            className={`flex ${index % 2 === 0 ? "justify-start" : "justify-end"}`}
                          >
                            <div className="max-w-[65%] rounded-2xl px-4 py-2">
                              <div className="h-4 w-48 bg-slate-200 rounded animate-pulse mb-2" />
                              <div className="h-3 w-16 bg-slate-200 rounded animate-pulse" />
                            </div>
                          </div>
                        ))}
                      </>
                    ) : (
                      messages.map((message) => (
                        <div
                          key={message.id}
                          className={`flex ${message.from === "candidate" ? "justify-start" : "justify-end"}`}
                        >
                          <div
                            className={`max-w-[65%] rounded-2xl px-4 py-2 text-sm ${message.from === "candidate"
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
                      ))
                    )}
                  </div>
                </div>

                <div className="relative border-t border-[#EEF2FF] px-5 py-4">
                  {canSendMessages ? (
                    <>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void sendMessage(e);
                        }}
                        className="relative"
                      >
                        <input
                          value={draft}
                          onChange={(event) => setDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" && !event.shiftKey) {
                              event.preventDefault();
                              void sendMessage(event);
                            }
                          }}
                          className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-3 pl-12 pr-11 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                          placeholder="...Type message"
                        />
                        <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
                          <button
                            type="button"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 cursor-pointer"
                            aria-label="Emoji"
                          >
                            <Smile className="h-5 w-5 text-[#6B7385]" />
                          </button>
                          <button
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2146f5] text-white cursor-pointer"
                            type="submit"
                            aria-label="Send message"
                          >
                            <ArrowLeft className="h-4 w-4" />
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <div className="rounded-xl border border-[#E2E8FF] bg-[#F7F9FF] px-4 py-3 text-sm text-slate-600">
                      Messaging is employer-initiated. You can receive updates here.
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-[#EEF2FF] px-5 py-4">
                  <div className="h-10 w-10 rounded-full bg-slate-200 animate-pulse" />
                  <div className="flex-1">
                    <div className="h-4 w-32 bg-slate-200 rounded animate-pulse mb-2" />
                    <div className="h-3 w-24 bg-slate-200 rounded animate-pulse" />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4">
                  <div className="space-y-3">
                    {[...Array(4)].map((_, index) => (
                      <div
                        key={`message-skeleton-${index}`}
                        className={`flex ${index % 2 === 0 ? "justify-start" : "justify-end"}`}
                      >
                        <div className="max-w-[65%] rounded-2xl px-4 py-2">
                          <div className="h-4 w-48 bg-slate-200 rounded animate-pulse mb-2" />
                          <div className="h-3 w-16 bg-slate-200 rounded animate-pulse" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </CandidateDashboardShell>
  );
}
