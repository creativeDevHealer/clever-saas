"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";
import { X } from "lucide-react";

import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerMessagesPanel, { type EmployerThread } from "../components/EmployerMessagesPanel";
import EmployerMessagesToolbar from "../components/EmployerMessagesToolbar";
import type { ThreadMessage } from "../components/EmployerMessagesPanel";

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

function field(label: string, value: string | number | null | undefined, opts?: { preWrap?: boolean }) {
  if (value == null || value === "") return null;
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-sm text-slate-700 ${opts?.preWrap ? "whitespace-pre-wrap" : ""}`}>{String(value)}</p>
    </div>
  );
}

function CandidateProfileModalContent({ candidate }: { candidate: Record<string, unknown> }) {
  const fullName = candidate.fullName as string | undefined;
  const email = candidate.email as string | null | undefined;
  const phone = candidate.phone as string | null | undefined;
  const agentType = candidate.agentType as string | null | undefined;
  const jobRegion = candidate.jobRegion as string | null | undefined;
  const residenceCity = candidate.residenceCity as string | null | undefined;
  const employmentType = candidate.employmentType as string | null | undefined;
  const employmentScope = candidate.employmentScope as string | null | undefined;
  const languages = candidate.languages as string | null | undefined;
  const leadTypes = candidate.leadTypes as string | null | undefined;
  const availability = candidate.availability as string | null | undefined;
  const baseSalaryExpectation = candidate.baseSalaryExpectation as number | null | undefined;
  const totalSalaryExpectation = candidate.totalSalaryExpectation as number | null | undefined;
  const profilePictureUrl = candidate.profilePictureUrl as string | null | undefined;
  const educationInstitution = candidate.educationInstitution as string | null | undefined;
  const educationProgram = candidate.educationProgram as string | null | undefined;
  const educationStartYear = candidate.educationStartYear as number | null | undefined;
  const educationEndYear = candidate.educationEndYear as number | null | undefined;
  const employmentHistory = candidate.employmentHistory as Array<{ roleTitle?: string; companyName?: string; startYear?: number; endYear?: number | null }> | undefined;
  const assessment = candidate.assessment as { confidenceScore?: number | null; objectionHandlingScore?: number | null; proactivityScore?: number | null; resilienceScore?: number | null } | null | undefined;
  const fitPercent = candidate.fitPercent as number | undefined;
  const appliedFor = candidate.appliedFor as string | null | undefined;
  const resumeUrl = candidate.resumeUrl as string | null | undefined;
  const coverLetterUrl = candidate.coverLetterUrl as string | null | undefined;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        {profilePictureUrl ? (
          <img
            src={profilePictureUrl}
            alt={fullName ?? "Candidate"}
            className="h-16 w-16 rounded-full object-cover border-2 border-slate-200"
          />
        ) : (
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] flex items-center justify-center text-xl font-semibold text-slate-600">
            {fullName ? getInitials(fullName) : "?"}
          </div>
        )}
        <div className="flex-1 min-w-0">
          {field("Name", fullName)}
          {field("Applied for", appliedFor)}
          {fitPercent != null ? field("Match", `${fitPercent}%`) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Contact</h3>
        <div className="space-y-3">
          {field("Email", email)}
          {field("Phone", phone)}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Profile</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("Agent type", agentType)}
          {field("Job region", jobRegion)}
          {field("Residence city", residenceCity)}
          {field("Employment type", employmentType)}
          {field("Employment scope", employmentScope)}
          {field("Languages", languages)}
          {field("Lead types", leadTypes)}
          {field("Availability", availability)}
        </div>
      </div>

      {(baseSalaryExpectation != null || totalSalaryExpectation != null) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Salary expectations (₪/month)</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {baseSalaryExpectation != null ? field("Base salary expectation", baseSalaryExpectation.toLocaleString()) : null}
            {totalSalaryExpectation != null ? field("Total salary expectation", totalSalaryExpectation.toLocaleString()) : null}
          </div>
        </div>
      )}

      {(educationInstitution || educationProgram) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Education</h3>
          <div className="space-y-3">
            {field("Institution", educationInstitution)}
            {field("Program", educationProgram)}
            {(educationStartYear != null || educationEndYear != null) && (
              <div>
                <p className="text-xs font-medium text-slate-500">Years</p>
                <p className="mt-1 text-sm text-slate-700">
                  {educationStartYear ?? "?"} – {educationEndYear ?? "Present"}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {employmentHistory && employmentHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Employment history</h3>
          <ul className="space-y-3">
            {employmentHistory.map((entry, i) => (
              <li key={i} className="text-sm text-slate-700">
                <span className="font-medium">{entry.roleTitle ?? "—"}</span>
                {entry.companyName ? ` at ${entry.companyName}` : ""}
                {entry.startYear != null || entry.endYear != null
                  ? ` (${entry.startYear ?? "?"} – ${entry.endYear ?? "Present"})`
                  : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {assessment && (assessment.confidenceScore != null || assessment.objectionHandlingScore != null || assessment.proactivityScore != null || assessment.resilienceScore != null) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Assessment scores</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {assessment.confidenceScore != null ? field("Confidence", assessment.confidenceScore) : null}
            {assessment.objectionHandlingScore != null ? field("Objection handling", assessment.objectionHandlingScore) : null}
            {assessment.proactivityScore != null ? field("Proactivity", assessment.proactivityScore) : null}
            {assessment.resilienceScore != null ? field("Resilience", assessment.resilienceScore) : null}
          </div>
        </div>
      )}

      {(resumeUrl || coverLetterUrl) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Attachments</h3>
          <div className="flex flex-wrap gap-2">
            {resumeUrl ? (
              <a href={resumeUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#2146f5] hover:underline">
                Resume
              </a>
            ) : null}
            {coverLetterUrl ? (
              <a href={coverLetterUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#2146f5] hover:underline">
                Cover letter
              </a>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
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
  const [currentUserRole, setCurrentUserRole] = useState<"EMPLOYER" | "CANDIDATE">("EMPLOYER");
  const threadsLoadedRef = useRef(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalCandidateId, setProfileModalCandidateId] = useState<string | null>(null);
  const [profileModalData, setProfileModalData] = useState<Record<string, unknown> | null>(null);
  const [profileModalLoading, setProfileModalLoading] = useState(false);
  const [scrollToBottomTrigger, setScrollToBottomTrigger] = useState(0);

  const fetchThreads = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/conversations", { cache: "no-store" });
      const payload = (await response.json()) as {
        error?: string;
        conversations?: Array<{
          id: string;
          candidate: { id: string; fullName: string; profilePictureUrl?: string | null };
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
        candidateId: conversation.candidate.id,
        candidateName: conversation.candidate.fullName,
        candidateProfilePictureUrl: conversation.candidate.profilePictureUrl ?? null,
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
        setError(payload.error ?? "Failed to load thread messages.");
        return;
      }

      const messageList = payload.messages;
      const timeFormatter = new Intl.DateTimeFormat("en-GB", {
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
              unread: false,
              messages: mergeServerWithPendingMessages(fromApi, thread.messages),
            }
            : thread,
        ),
      );
    } catch {
      setError("Unexpected network error while loading thread messages.");
    } finally {
      if (showLoading) {
        setMessagesLoading(false);
      }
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

  useEffect(() => {
    if (!profileModalOpen || !profileModalCandidateId) {
      setProfileModalData(null);
      return;
    }
    let active = true;
    setProfileModalLoading(true);
    fetch(`/api/employer/candidates/${profileModalCandidateId}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: { error?: string; candidate?: Record<string, unknown> }) => {
        if (!active) return;
        setProfileModalLoading(false);
        setProfileModalData(payload.candidate ?? null);
      })
      .catch(() => {
        if (active) setProfileModalLoading(false);
        setProfileModalData(null);
      });
    return () => {
      active = false;
    };
  }, [profileModalOpen, profileModalCandidateId]);

  const openCandidateProfile = useCallback((candidateId: string) => {
    setProfileModalCandidateId(candidateId);
    setProfileModalOpen(true);
  }, []);

  const closeProfileModal = useCallback(() => {
    setProfileModalOpen(false);
    setProfileModalCandidateId(null);
    setProfileModalData(null);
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
    const timeFormatter = new Intl.DateTimeFormat("en-GB", {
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
          setError(payload.error ?? "Failed to send message.");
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
        setError("Unexpected network error while sending message.");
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
      />

      {profileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={closeProfileModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="candidate-profile-modal-title"
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 flex-shrink-0">
              <h2 id="candidate-profile-modal-title" className="text-lg font-semibold text-slate-900">
                Candidate profile
              </h2>
              <button
                type="button"
                onClick={closeProfileModal}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {profileModalLoading ? (
                <div className="space-y-4 animate-pulse">
                  <div className="h-5 w-40 rounded bg-slate-200" />
                  <div className="h-4 w-full rounded bg-slate-200" />
                  <div className="h-4 w-4/5 rounded bg-slate-200" />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="h-16 rounded-xl bg-slate-200" />
                    <div className="h-16 rounded-xl bg-slate-200" />
                  </div>
                </div>
              ) : profileModalData ? (
                <CandidateProfileModalContent candidate={profileModalData} />
              ) : (
                <p className="text-sm text-slate-500 py-6">Could not load candidate profile.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </EmployerDashboardShell>
  );
}
