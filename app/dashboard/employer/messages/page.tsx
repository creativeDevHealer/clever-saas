"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerMessagesPanel, { type EmployerThread } from "../components/EmployerMessagesPanel";
import EmployerMessagesToolbar from "../components/EmployerMessagesToolbar";

type MessagesView = "all" | "unread" | "candidate_updates";

export default function EmployerMessagesPage() {
  const [threads, setThreads] = useState<EmployerThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [threadSearch, setThreadSearch] = useState("");
  const [draftMessage, setDraftMessage] = useState("");
  const [activeView, setActiveView] = useState<MessagesView>("all");

  const fetchThreads = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/conversations", { cache: "no-store" });
      const payload = (await response.json()) as {
        error?: string;
        conversations?: Array<{
          id: string;
          candidate: { fullName: string };
          job?: { title: string } | null;
          lastMessage?: {
            body: string;
            sender?: { role?: "CANDIDATE" | "EMPLOYER" };
          } | null;
          updatedAt: string;
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.conversations) {
        setError(payload.error ?? "Failed to load message threads.");
        return;
      }

      const formatter = new Intl.DateTimeFormat("en-GB", {
        dateStyle: "short",
        timeStyle: "short",
      });

      const mapped: EmployerThread[] = payload.conversations.map((conversation) => ({
        id: conversation.id,
        candidateName: conversation.candidate.fullName,
        role: conversation.job?.title ?? "General conversation",
        preview: conversation.lastMessage?.body ?? "No messages yet",
        updatedAt: formatter.format(new Date(conversation.updatedAt)),
        unread: Boolean(conversation.lastMessage?.sender?.role === "CANDIDATE"),
        messages: [],
      }));

      setThreads(mapped);
      setActiveThreadId((prev) => {
        if (prev && mapped.some((thread) => thread.id === prev)) {
          return prev;
        }
        return mapped[0]?.id ?? "";
      });
    } catch {
      setError("Unexpected network error while loading message threads.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) {
      return;
    }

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
          sender: { role: "EMPLOYER" | "CANDIDATE" };
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.messages) {
        setError(payload.error ?? "Failed to load thread messages.");
        return;
      }

      const messageList = payload.messages;
      const timeFormatter = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      });

      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === conversationId
            ? {
                ...thread,
                unread: false,
                messages: messageList.map((message) => ({
                  id: message.id,
                  body: message.body,
                  from: message.sender.role === "EMPLOYER" ? "employer" : "candidate",
                  at: timeFormatter.format(new Date(message.createdAt)),
                })),
              }
            : thread,
        ),
      );
    } catch {
      setError("Unexpected network error while loading thread messages.");
    }
  }, []);

  useEffect(() => {
    void fetchThreads();
  }, [fetchThreads]);

  useEffect(() => {
    if (!activeThreadId) {
      return;
    }
    void loadMessages(activeThreadId);
  }, [activeThreadId, loadMessages]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const conversationId = params.get("conversation");
    if (!conversationId) {
      return;
    }
    setActiveThreadId(conversationId);
  }, []);

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return threads.filter((thread) => {
      if (activeView === "unread" && !thread.unread) {
        return false;
      }
      if (activeView === "candidate_updates" && !thread.role.toLowerCase().includes("sales")) {
        return false;
      }
      if (!q) {
        return true;
      }
      return `${thread.candidateName} ${thread.preview} ${thread.role}`
        .toLowerCase()
        .includes(q);
    });
  }, [threads, threadSearch, activeView]);

  const unreadCount = useMemo(
    () => threads.filter((thread) => thread.unread).length,
    [threads],
  );

  const markAllRead = () => {
    setThreads((prev) => prev.map((thread) => ({ ...thread, unread: false })));
  };

  const composeMessage = () => {
    if (threads.length > 0) {
      setActiveThreadId(threads[0].id);
    }
  };

  const selectThread = (id: string) => {
    setActiveThreadId(id);
    setThreads((prev) =>
      prev.map((thread) => (thread.id === id ? { ...thread, unread: false } : thread)),
    );
  };

  const sendMessage = () => {
    const trimmed = draftMessage.trim();
    if (!trimmed || !activeThreadId || sending) {
      return;
    }

    setSending(true);
    setError("");

    void (async () => {
      try {
        const response = await fetch(`/api/conversations/${activeThreadId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: trimmed }),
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

        setDraftMessage("");
        await Promise.all([loadMessages(activeThreadId), fetchThreads()]);
      } catch {
        setError("Unexpected network error while sending message.");
      } finally {
        setSending(false);
      }
    })();
  };

  const visibleActiveThreadId =
    filteredThreads.find((thread) => thread.id === activeThreadId)?.id ??
    filteredThreads[0]?.id ??
    "";

  return (
    <EmployerDashboardShell
      toolbar={
        <EmployerMessagesToolbar
          totalThreads={threads.length}
          unreadCount={unreadCount}
          activeView={activeView}
          onViewChange={setActiveView}
          onCompose={composeMessage}
          onMarkAllRead={markAllRead}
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

      {loading ? (
        <div className="px-6 py-6 text-center text-sm text-slate-500">
          Loading messages...
        </div>
      ) : filteredThreads.length > 0 ? (
        <EmployerMessagesPanel
          threads={filteredThreads}
          activeThreadId={visibleActiveThreadId}
          onSelectThread={selectThread}
          onSearchThread={setThreadSearch}
          threadSearch={threadSearch}
          draftMessage={draftMessage}
          onDraftMessageChange={setDraftMessage}
          onSendMessage={sendMessage}
        />
      ) : (
        <div className="flex h-full items-center justify-center px-6 text-sm text-slate-500">
          No threads found for the current filters.
        </div>
      )}
    </EmployerDashboardShell>
  );
}
