"use client";

import { useMemo, useState } from "react";

import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerMessagesPanel, { type EmployerThread } from "../components/EmployerMessagesPanel";
import EmployerMessagesToolbar from "../components/EmployerMessagesToolbar";

const initialThreads: EmployerThread[] = [
  {
    id: "thread-1",
    candidateName: "Ariela Cohen",
    role: "Phone sales specialist",
    preview: "I can join a quick intro call tomorrow morning.",
    updatedAt: "Today 10:11",
    unread: true,
    messages: [
      {
        id: "m-1",
        from: "candidate",
        body: "Hi, I reviewed the role and it looks relevant.",
        at: "09:55",
      },
      {
        id: "m-2",
        from: "employer",
        body: "Great. Are you available for a short screening call?",
        at: "10:02",
      },
    ],
  },
  {
    id: "thread-2",
    candidateName: "Noam Levi",
    role: "Field sales manager",
    preview: "Can we move the interview to Wednesday?",
    updatedAt: "Yesterday 17:42",
    unread: false,
    messages: [
      {
        id: "m-3",
        from: "candidate",
        body: "Can we move the interview to Wednesday?",
        at: "17:42",
      },
    ],
  },
  {
    id: "thread-3",
    candidateName: "Maya Ben Haim",
    role: "Online closer",
    preview: "Sent my latest performance breakdown.",
    updatedAt: "Yesterday 12:06",
    unread: true,
    messages: [
      {
        id: "m-4",
        from: "candidate",
        body: "I sent my latest performance breakdown, please review.",
        at: "12:06",
      },
    ],
  },
];

export default function EmployerMessagesPage() {
  const [threads, setThreads] = useState(initialThreads);
  const [activeThreadId, setActiveThreadId] = useState(initialThreads[0].id);
  const [threadSearch, setThreadSearch] = useState("");
  const [draftMessage, setDraftMessage] = useState("");
  const [activeView, setActiveView] = useState<"all" | "unread" | "candidate_updates">("all");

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
    if (!trimmed) {
      return;
    }

    setThreads((prev) =>
      prev.map((thread) => {
        if (thread.id !== activeThreadId) {
          return thread;
        }
        return {
          ...thread,
          preview: trimmed,
          updatedAt: "Just now",
          unread: false,
          messages: [
            ...thread.messages,
            {
              id: `${thread.id}-${Date.now()}`,
              from: "employer",
              body: trimmed,
              at: "Now",
            },
          ],
        };
      }),
    );
    setDraftMessage("");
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
      {filteredThreads.length > 0 ? (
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
        <div className="flex h-full items-center justify-center text-sm text-slate-500">
          No threads found for the current search.
        </div>
      )}
    </EmployerDashboardShell>
  );
}
