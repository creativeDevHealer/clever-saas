"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerMessagesPanel, { type EmployerThread } from "../components/EmployerMessagesPanel";
import EmployerMessagesToolbar from "../components/EmployerMessagesToolbar";

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  if (chunks.length === 1) return chunks[0].slice(0, 1).toUpperCase();
  return `${chunks[0].slice(0, 1)}${chunks[chunks.length - 1].slice(0, 1)}`.toUpperCase();
}

export default function EmployerMessagesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [threads, setThreads] = useState<EmployerThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [threadSearch, setThreadSearch] = useState("");
  const [draftMessage, setDraftMessage] = useState("");
  const [userInitials, setUserInitials] = useState("U");
  const threadsLoadedRef = useRef(false);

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
      threadsLoadedRef.current = true;

      // Check URL for conversation ID on initial load
      const conversationIdFromUrl = new URLSearchParams(window.location.search).get("conversation");
      if (conversationIdFromUrl && mapped.some((thread) => thread.id === conversationIdFromUrl)) {
        setActiveThreadId(conversationIdFromUrl);
      } else {
        const firstId = mapped[0]?.id ?? "";
        if (firstId && !conversationIdFromUrl) {
          router.replace(`/dashboard/employer/messages?conversation=${firstId}`, { scroll: false });
        }
        if (firstId) {
          setActiveThreadId(firstId);
        }
      }
    } catch {
      setError("Unexpected network error while loading message threads.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) {
      return;
    }

    setMessagesLoading(true);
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
    } finally {
      setMessagesLoading(false);
    }
  }, []);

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

  // Load threads only once on initial mount
  useEffect(() => {
    void fetchThreads();
  }, []);

  // Load messages when activeThreadId changes and threads are loaded
  useEffect(() => {
    if (activeThreadId && threadsLoadedRef.current) {
      // Check if messages are already loaded for this thread
      const thread = threads.find((t) => t.id === activeThreadId);
      // Only load if thread exists but has no messages loaded yet, or if thread doesn't exist but threads are loaded
      if ((thread && thread.messages.length === 0) || (!thread && threads.length > 0)) {
        void loadMessages(activeThreadId);
      }
    }
  }, [activeThreadId, threads, loadMessages]);

  // Sync URL when conversation ID from URL changes
  useEffect(() => {
    const conversationIdFromUrl = searchParams.get("conversation");
    if (conversationIdFromUrl && conversationIdFromUrl !== activeThreadId && threads.length > 0) {
      // Only update if the thread exists
      if (threads.some((thread) => thread.id === conversationIdFromUrl)) {
        setActiveThreadId(conversationIdFromUrl);
      }
    }
  }, [searchParams, activeThreadId, threads]);

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) =>
      `${thread.candidateName} ${thread.preview} ${thread.role}`
        .toLowerCase()
        .includes(q),
    );
  }, [threads, threadSearch]);

  const unreadCount = useMemo(
    () => threads.filter((thread) => thread.unread).length,
    [threads],
  );

  const selectThread = (id: string) => {
    setActiveThreadId(id);
    setThreads((prev) =>
      prev.map((thread) => (thread.id === id ? { ...thread, unread: false } : thread)),
    );
    // Update URL with conversation ID
    router.push(`/dashboard/employer/messages?conversation=${id}`, { scroll: false });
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
        await loadMessages(activeThreadId);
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

      <EmployerMessagesPanel
        threads={filteredThreads}
        activeThreadId={visibleActiveThreadId}
        onSelectThread={selectThread}
        onSearchThread={setThreadSearch}
        threadSearch={threadSearch}
        draftMessage={draftMessage}
        onDraftMessageChange={setDraftMessage}
        onSendMessage={sendMessage}
        userInitials={userInitials}
        threadsLoading={loading}
        messagesLoading={messagesLoading}
      />
    </EmployerDashboardShell>
  );
}
