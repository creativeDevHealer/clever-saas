"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";
import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerMessagesPanel, { type EmployerThread } from "../components/EmployerMessagesPanel";
import EmployerMessagesToolbar from "../components/EmployerMessagesToolbar";
import type { ThreadMessage } from "../components/EmployerMessagesPanel";

const CONVERSATIONS_PAGE_SIZE = 20;

const EmployerCandidateProfileModal = dynamic(
  () =>
    import("../components/EmployerCandidateProfileModal").then((m) => m.EmployerCandidateProfileModal),
  {
    ssr: false,
    loading: () => (
      <div
        className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-4"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-10 w-10 animate-spin text-slate-600" aria-hidden />
      </div>
    ),
  },
);

function mergeServerWithPendingMessages(
  fromServer: ThreadMessage[],
  current: ThreadMessage[],
): ThreadMessage[] {
  const pending = current.filter((m) => m.id.startsWith("temp-"));
  const merged = [...fromServer];
  for (const p of pending) {
    const alreadyHave = merged.some((m) => m.body === p.body && m.from === p.from);
    if (!alreadyHave) merged.push(p);
  }
  return merged;
}

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  if (chunks.length === 1) return chunks[0].slice(0, 1).toUpperCase();
  return `${chunks[0].slice(0, 1)}${chunks[chunks.length - 1].slice(0, 1)}`.toUpperCase();
}

export default function EmployerMessagesPage() {
  const t = useTranslations("employerMessages");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [threads, setThreads] = useState<EmployerThread[]>([]);
  const [threadsPage, setThreadsPage] = useState(1);
  const [threadsHasMore, setThreadsHasMore] = useState(false);
  const [loadingMoreThreads, setLoadingMoreThreads] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [threadSearch, setThreadSearch] = useState("");
  const [draftMessage, setDraftMessage] = useState("");
  const [userInitials, setUserInitials] = useState("U");
  const [currentUserRole, setCurrentUserRole] = useState<"EMPLOYER" | "CANDIDATE">("EMPLOYER");
  const threadsLoadedRef = useRef(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const conversationListChannelRef = useRef<RealtimeChannel | null>(null);
  const [employerId, setEmployerId] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalCandidateId, setProfileModalCandidateId] = useState<string | null>(null);
  const [profileModalJobId, setProfileModalJobId] = useState<string | null>(null);
  const [profileModalJobTitle, setProfileModalJobTitle] = useState<string | null>(null);
  const [scrollToBottomTrigger, setScrollToBottomTrigger] = useState(0);

  const fetchThreads = useCallback(async (
    pageNum: number,
    append: boolean,
    opts?: { quiet?: boolean },
  ) => {
    if (append) {
      setLoadingMoreThreads(true);
    } else if (!opts?.quiet) {
      setLoading(true);
    }
    setError("");

    try {
      const response = await fetch(
        `/api/conversations?page=${pageNum}&pageSize=${CONVERSATIONS_PAGE_SIZE}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as {
        error?: string;
        hasMore?: boolean;
        conversations?: Array<{
          id: string;
          candidate: { id: string; fullName: string; profilePictureUrl?: string | null };
          job?: { id: string; title: string } | null;
          lastMessage?: {
            body: string;
            sender?: { role?: "CANDIDATE" | "EMPLOYER" };
          } | null;
          updatedAt: string;
          unreadCount?: number;
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.conversations) {
        setError(payload.error ?? t("errorLoadThreads"));
        return;
      }

      const intlLocale = locale === "he" ? "he-IL" : "en-GB";
      const formatter = new Intl.DateTimeFormat(intlLocale, {
        dateStyle: "short",
        timeStyle: "short",
      });

      const mapped: EmployerThread[] = payload.conversations.map((conversation) => ({
        id: conversation.id,
        candidateId: conversation.candidate.id,
        candidateName: conversation.candidate.fullName,
        candidateProfilePictureUrl: conversation.candidate.profilePictureUrl ?? null,
        jobId: conversation.job?.id ?? null,
        jobTitle: conversation.job?.title ?? null,
        role: conversation.job?.title ?? t("generalConversation"),
        preview: conversation.lastMessage?.body ?? t("noMessagesYet"),
        updatedAt: formatter.format(new Date(conversation.updatedAt)),
        unreadCount: Math.max(0, conversation.unreadCount ?? 0),
        messages: [],
      }));

      setThreads((prev) => (append ? [...prev, ...mapped] : mapped));
      setThreadsHasMore(Boolean(payload.hasMore));
      setThreadsPage(pageNum);
      threadsLoadedRef.current = true;

      if (!append) {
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
      }
    } catch {
      setError(t("errorNetworkLoadThreads"));
    } finally {
      if (append) {
        setLoadingMoreThreads(false);
      } else if (!opts?.quiet) {
        setLoading(false);
      }
    }
  }, [router, locale, t]);

  const handleLoadMoreThreads = useCallback(() => {
    void fetchThreads(threadsPage + 1, true);
  }, [fetchThreads, threadsPage]);

  const loadMessages = useCallback(async (conversationId: string, showLoading = true) => {
    if (!conversationId) {
      return;
    }

    if (showLoading) {
      setMessagesLoading(true);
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
        setError(payload.error ?? t("errorLoadMessages"));
        return;
      }

      const messageList = payload.messages;
      const intlLocale = locale === "he" ? "he-IL" : "en-GB";
      const timeFormatter = new Intl.DateTimeFormat(intlLocale, {
        hour: "2-digit",
        minute: "2-digit",
      });

      const fromApi = messageList.map((message) => ({
        id: message.id,
        body: message.body,
        from: (message.sender.role === "EMPLOYER" ? "employer" : "candidate") as "employer" | "candidate",
        at: timeFormatter.format(new Date(message.createdAt)),
        createdAt: message.createdAt,
      }));

      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === conversationId
            ? {
              ...thread,
              unreadCount: 0,
              messages: mergeServerWithPendingMessages(fromApi, thread.messages),
            }
            : thread,
        ),
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("clever-messaging-read"));
      }
    } catch {
      setError(t("errorNetworkMessages"));
    } finally {
      if (showLoading) {
        setMessagesLoading(false);
      }
    }
  }, [locale, t]);

  useEffect(() => {
    void (async () => {
      const meResponse = await fetch("/api/auth/me", { cache: "no-store" });
      if (meResponse.ok) {
        const mePayload = (await meResponse.json()) as {
          user?: { fullName?: string };
          employer?: { id?: string } | null;
        };
        if (mePayload.user?.fullName) {
          setUserInitials(getInitials(mePayload.user.fullName));
        }
        if (mePayload.employer?.id) {
          setEmployerId(mePayload.employer.id);
        }
      }
    })();
  }, []);

  useEffect(() => {
    void fetchThreads(1, false);
  }, [fetchThreads]);

  useEffect(() => {
    if (!employerId) return;
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel(`conversation-list-employer:${employerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "Conversation",
          filter: `employerId=eq.${employerId}`,
        },
        () => {
          void fetchThreads(1, false, { quiet: true });
        },
      )
      .subscribe();
    conversationListChannelRef.current = channel;
    return () => {
      void supabase.removeChannel(channel);
      conversationListChannelRef.current = null;
    };
  }, [employerId, fetchThreads]);

  useEffect(() => {
    if (!activeThreadId) {
      if (channelRef.current) {
        const supabase = getSupabaseClient();
        void supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      return;
    }

    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`messages:${activeThreadId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "Message",
          filter: `conversationId=eq.${activeThreadId}`,
        },
        () => {
          void loadMessages(activeThreadId, false);
        },
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [activeThreadId, loadMessages]);

  useEffect(() => {
    if (activeThreadId && threadsLoadedRef.current) {
      const thread = threads.find((t) => t.id === activeThreadId);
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

  const openCandidateProfile = useCallback(
    (candidateId: string, jobId?: string | null, jobTitle?: string | null) => {
      setProfileModalCandidateId(candidateId);
      setProfileModalJobId(jobId ?? null);
      setProfileModalJobTitle(jobTitle ?? null);
      setProfileModalOpen(true);
    },
    [],
  );

  const closeProfileModal = useCallback(() => {
    setProfileModalOpen(false);
    setProfileModalCandidateId(null);
    setProfileModalJobId(null);
    setProfileModalJobTitle(null);
  }, []);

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
    () => threads.filter((thread) => thread.unreadCount > 0).length,
    [threads],
  );

  const selectThread = (id: string) => {
    setActiveThreadId(id);
    setThreads((prev) =>
      prev.map((thread) => (thread.id === id ? { ...thread, unreadCount: 0 } : thread)),
    );
    // Update URL with conversation ID
    router.push(`/dashboard/employer/messages?conversation=${id}`, { scroll: false });
  };

  const sendMessage = (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    const trimmed = draftMessage.trim();
    if (!trimmed || !activeThreadId || sending) {
      return;
    }

    setSending(true);
    setError("");

    const tempId = `temp-${Date.now()}`;
    const intlLocale = locale === "he" ? "he-IL" : "en-GB";
    const timeFormatter = new Intl.DateTimeFormat(intlLocale, {
      hour: "2-digit",
      minute: "2-digit",
    });

    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === activeThreadId
          ? {
            ...thread,
            messages: [
              ...thread.messages,
              {
                id: tempId,
                body: trimmed,
                from: "employer" as const,
                at: timeFormatter.format(new Date()),
                createdAt: new Date().toISOString(),
              },
            ],
          }
          : thread,
      ),
    );

    setDraftMessage("");
    setScrollToBottomTrigger((t) => t + 1);

    void (async () => {
      try {
        const response = await fetch(`/api/conversations/${activeThreadId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: trimmed }),
        });
        const payload = (await response.json()) as { error?: string; message?: { id: string } };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok) {
          setError(payload.error ?? t("errorSendMessage"));
          setThreads((prev) =>
            prev.map((thread) =>
              thread.id === activeThreadId
                ? {
                  ...thread,
                  messages: thread.messages.filter((msg) => msg.id !== tempId),
                }
                : thread,
            ),
          );
          setDraftMessage(trimmed);
          return;
        }

        if (payload.message) {
          setThreads((prev) =>
            prev.map((thread) =>
              thread.id === activeThreadId
                ? {
                  ...thread,
                  messages: thread.messages.map((msg) =>
                    msg.id === tempId
                      ? {
                        ...msg,
                        id: payload.message!.id,
                      }
                      : msg,
                  ),
                }
                : thread,
            ),
          );
        }
      } catch {
        setError(t("errorNetworkSend"));
        setThreads((prev) =>
          prev.map((thread) =>
            thread.id === activeThreadId
              ? {
                ...thread,
                messages: thread.messages.filter((msg) => msg.id !== tempId),
              }
              : thread,
          ),
        );
        setDraftMessage(trimmed);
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
        onViewCandidateProfile={openCandidateProfile}
        userInitials={userInitials}
        threadsLoading={loading}
        messagesLoading={messagesLoading}
        scrollToBottomTrigger={scrollToBottomTrigger}
        threadsHasMore={threadsHasMore}
        loadingMoreThreads={loadingMoreThreads}
        onLoadMoreThreads={handleLoadMoreThreads}
      />

      {profileModalOpen && profileModalCandidateId ? (
        <EmployerCandidateProfileModal
          open={profileModalOpen}
          onClose={closeProfileModal}
          candidateId={profileModalCandidateId}
          jobId={profileModalJobId}
          jobTitle={profileModalJobTitle}
        />
      ) : null}
    </EmployerDashboardShell>
  );
}
