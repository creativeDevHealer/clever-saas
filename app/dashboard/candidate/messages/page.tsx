"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Briefcase, ChevronDown, ChevronRight, Search, Smile, X } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

import { formatJobPostingFieldDisplayValue } from "@/lib/job-posting-field-labels";
import {
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  parseMultiSelect,
  REQUIRED_EXPERIENCE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
} from "@/lib/matching-criteria";
import LoadMoreButton from "../../components/LoadMoreButton";
import CandidateDashboardShell from "../components/CandidateDashboardShell";
import CandidateMessagesToolbar from "../components/CandidateMessagesToolbar";

const CONVERSATIONS_PAGE_SIZE = 20;

const EmojiPicker = dynamic(
  () => import("emoji-picker-react").then((mod) => mod.default),
  { ssr: false },
);


function optionLabel(options: Array<{ value: string; label: string }>, value: string) {
  const v = value?.trim().toLowerCase();
  const opt = options.find((o) => o.value.toLowerCase() === v);
  return opt?.label ?? value ?? "—";
}

type CandidateThread = {
  id: string;
  employer: string;
  employerLogoUrl?: string | null;
  employerIdentityHidden: boolean;
  role: string;
  jobId: string | null;
  preview: string;
  unreadCount: number;
  updatedAt: string;
};

type CandidateMessage = {
  id: string;
  from: "candidate" | "employer";
  body: string;
  at: string;
  createdAt: string;
};

function mergeServerWithPendingMessages(
  fromServer: CandidateMessage[],
  current: CandidateMessage[],
): CandidateMessage[] {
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

function getDateKey(iso: string): string {
  return iso.slice(0, 10);
}

function groupMessagesByDate(
  messages: CandidateMessage[],
  formatDateLabel: (iso: string) => string,
): { dateKey: string; label: string; messages: CandidateMessage[] }[] {
  const byDate = new Map<string, CandidateMessage[]>();
  for (const m of messages) {
    const key = getDateKey(m.createdAt);
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key)!.push(m);
  }
  const keys = Array.from(byDate.keys()).sort();
  return keys.map((dateKey) => ({
    dateKey,
    label: formatDateLabel(dateKey + "T12:00:00.000Z"),
    messages: byDate.get(dateKey)!,
  }));
}

function section(
  label: string,
  value: string | number | null | undefined,
  opts?: { preWrap?: boolean; multiLine?: boolean },
) {
  if (value == null || value === "") return null;
  const v = String(value);
  return (
    <div key={label}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-sm text-slate-700 ${opts?.preWrap ? "whitespace-pre-wrap" : ""}`}>{v}</p>
    </div>
  );
}

function AppliedJobModalContent({
  job,
  optionLabel,
  t,
  translateLeadOrigin,
  translateCustomerType,
}: {
  job: Record<string, unknown>;
  optionLabel: (opts: Array<{ value: string; label: string }>, v: string) => string;
  t: (key: string) => string;
  translateLeadOrigin: (v: string) => string;
  translateCustomerType: (v: string) => string;
}) {
  const aj = (key: string) => t(`appliedJob.${key}`);
  const employer = job.employer as { companyName?: string | null; companyAnonymous?: boolean; industry?: string | null; user?: { fullName?: string } } | undefined;
  const title = (job.title as string) ?? "";
  const description = job.description as string | null | undefined;
  const keyResponsibilities = job.keyResponsibilities as string | null | undefined;
  const minimumRequirements = job.minimumRequirements as string | null | undefined;
  const workLocation = job.workLocation as string | null | undefined;
  const jobRegion = job.jobRegion as string | null | undefined;
  const salesInteractionFormat = job.salesInteractionFormat as string | null | undefined;
  const employmentType = job.employmentType as string | null | undefined;
  const employmentScope = job.employmentScope as string | null | undefined;
  const languagesRequired = job.languagesRequired as string | null | undefined;
  const leadOrigin = job.leadOrigin as string | null | undefined;
  const requiredExperience = job.requiredExperience as string | null | undefined;
  const customerTypes = job.customerTypes as string | null | undefined;
  const baseSalary = job.baseSalary as number | null | undefined;
  const averageTotalCompensation = job.averageTotalCompensation as number | null | undefined;
  const maximumTotalCompensation = job.maximumTotalCompensation as number | null | undefined;
  const totalSalary = job.totalSalary as number | null | undefined;
  const productsServicesSold = job.productsServicesSold as string | null | undefined;
  const trainingProgramAvailable = job.trainingProgramAvailable as string | null | undefined;
  const trainingProgramDuration = job.trainingProgramDuration as string | null | undefined;
  const salesRepBenefitsPerks = job.salesRepBenefitsPerks as string | null | undefined;
  const daysWorkingHoursRange = job.daysWorkingHoursRange as string | null | undefined;
  const salesMethodology = job.salesMethodology as string | null | undefined;
  const kpisMeasurements = job.kpisMeasurements as string | null | undefined;
  const coachingRoutineCoachType = job.coachingRoutineCoachType as string | null | undefined;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">{aj("jobInformation")}</h3>
        <div className="space-y-3">
          {section(aj("title"), title)}
          {description ? section(aj("description"), description, { preWrap: true }) : null}
          {keyResponsibilities ? section(aj("keyResponsibilities"), keyResponsibilities, { preWrap: true }) : null}
          {minimumRequirements ? section(aj("minimumRequirements"), minimumRequirements, { preWrap: true }) : null}
          {workLocation ? section(aj("workLocation"), workLocation) : null}
          {jobRegion ? section(aj("jobRegion"), parseMultiSelect(jobRegion).map((v) => optionLabel(JOB_REGION_OPTIONS, v)).join(", ")) : null}
        </div>
      </div>

      {/* <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Company</h3>
        <div className="space-y-3">
          {employer?.companyAnonymous ? section("Company", "Anonymous employer") : section("Company", employer?.companyName ?? employer?.user?.fullName ?? null)}
          {employer?.industry ? section("Industry", employer.industry) : null}
        </div>
      </div> */}

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">{aj("jobRequirements")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {salesInteractionFormat ? section(aj("salesInteractionFormat"), optionLabel(SALES_INTERACTION_FORMAT_OPTIONS, salesInteractionFormat)) : null}
          {employmentType ? section(aj("employmentType"), optionLabel(EMPLOYMENT_TYPE_OPTIONS, employmentType)) : null}
          {employmentScope ? section(aj("employmentScope"), optionLabel(EMPLOYMENT_SCOPE_OPTIONS, employmentScope)) : null}
          {languagesRequired ? section(aj("languages"), parseMultiSelect(languagesRequired).map((v) => optionLabel(LANGUAGE_OPTIONS, v)).join(", ")) : null}
          {leadOrigin
            ? section(aj("leadOrigin"), parseMultiSelect(leadOrigin).map((v) => translateLeadOrigin(v)).join(", "))
            : null}
          {requiredExperience ? section(aj("requiredExperience"), optionLabel(REQUIRED_EXPERIENCE_OPTIONS, requiredExperience)) : null}
          {customerTypes
            ? section(
              aj("customerTypes"),
              parseMultiSelect(customerTypes).map((v) => translateCustomerType(v)).join(", "),
            )
            : null}
          {daysWorkingHoursRange
            ? section(
              aj("daysWorkingHours"),
              formatJobPostingFieldDisplayValue("Days / working hours", daysWorkingHoursRange),
            )
            : null}
          {salesMethodology
            ? section(
              aj("salesMethodology"),
              formatJobPostingFieldDisplayValue("Sales methodology", salesMethodology),
            )
            : null}
          {kpisMeasurements
            ? section(
              aj("kpisMeasurements"),
              formatJobPostingFieldDisplayValue("KPIs / measurements", kpisMeasurements),
            )
            : null}
          {coachingRoutineCoachType
            ? section(
              aj("coachingRoutine"),
              formatJobPostingFieldDisplayValue(
                "Coaching routine & coach type",
                coachingRoutineCoachType,
              ),
            )
            : null}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">{aj("compensation")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {baseSalary != null ? section(aj("baseSalaryMonth"), baseSalary.toLocaleString()) : null}
          {averageTotalCompensation != null ? section(aj("avgTotalCompMonth"), averageTotalCompensation.toLocaleString()) : null}
          {maximumTotalCompensation != null ? section(aj("maxTotalCompMonth"), maximumTotalCompensation.toLocaleString()) : null}
          {totalSalary != null ? section(aj("totalSalaryMonth"), totalSalary.toLocaleString()) : null}
        </div>
      </div>

      {(productsServicesSold || trainingProgramAvailable || salesRepBenefitsPerks) ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{aj("additionalInformation")}</h3>
          <div className="space-y-3">
            {productsServicesSold ? section(aj("productsServicesSold"), productsServicesSold, { preWrap: true }) : null}
            {trainingProgramAvailable ? (
              <div>
                {section(
                  aj("trainingProgram"),
                  formatJobPostingFieldDisplayValue("Training program available", trainingProgramAvailable),
                )}
                {trainingProgramDuration ? section(aj("duration"), trainingProgramDuration) : null}
              </div>
            ) : null}
            {salesRepBenefitsPerks ? section(aj("benefitsPerks"), salesRepBenefitsPerks, { preWrap: true }) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function CandidateMessagesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("candidateMessages");
  const tm = useTranslations("matchingCriteria");
  const translateLeadOrigin = useCallback(
    (value: string) => tm(`leadOrigin.${value.trim().toLowerCase()}` as never),
    [tm],
  );
  const translateCustomerType = useCallback(
    (value: string) => tm(`customerType.${value.trim().toLowerCase()}` as never),
    [tm],
  );

  const locale = useLocale();
  const [threads, setThreads] = useState<CandidateThread[]>([]);
  const [conversationsPage, setConversationsPage] = useState(1);
  const [conversationsHasMore, setConversationsHasMore] = useState(false);
  const [loadingMoreConversations, setLoadingMoreConversations] = useState(false);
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
  const messageConversationIdRef = useRef("");
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [scrollToBottomTrigger, setScrollToBottomTrigger] = useState(0);
  const [collapsedDateKeys, setCollapsedDateKeys] = useState<Set<string>>(new Set());
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const emojiPickerContainerRef = useRef<HTMLDivElement>(null);
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [jobModalJobId, setJobModalJobId] = useState<string | null>(null);
  const [jobModalDetails, setJobModalDetails] = useState<Record<string, unknown> | null>(null);
  const [jobModalLoading, setJobModalLoading] = useState(false);
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const conversationListChannelRef = useRef<RealtimeChannel | null>(null);

  const formatMessageDateLabel = useCallback(
    (iso: string) => {
      const d = new Date(iso);
      const key = getDateKey(iso);
      const today = getDateKey(new Date().toISOString());
      const yesterday = getDateKey(new Date(Date.now() - 864e5).toISOString());
      if (key === today) return t("today");
      if (key === yesterday) return t("yesterday");
      const intlLocale = locale === "he" ? "he-IL" : "en-US";
      return new Intl.DateTimeFormat(intlLocale, { month: "long", day: "numeric" }).format(d);
    },
    [locale, t],
  );

  useEffect(() => {
    void (async () => {
      const meResponse = await fetch("/api/auth/me", { cache: "no-store" });
      if (meResponse.ok) {
        const mePayload = (await meResponse.json()) as {
          user?: { fullName?: string };
          candidate?: { id?: string } | null;
        };
        if (mePayload.user?.fullName) {
          setUserInitials(getInitials(mePayload.user.fullName));
        }
        if (mePayload.candidate?.id) {
          setCandidateId(mePayload.candidate.id);
        }
      }
    })();
  }, []);

  const fetchConversations = useCallback(async (
    pageNum: number,
    append: boolean,
    opts?: { quiet?: boolean },
  ) => {
    if (append) {
      setLoadingMoreConversations(true);
    } else if (!opts?.quiet) {
      setThreadsLoading(true);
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
          employer: {
            companyName?: string | null;
            fullName: string;
            logoUrl?: string | null;
            identityHidden?: boolean;
          };
          job?: { id: string; title: string } | null;
          lastMessage?: { body: string; sender?: { role?: "CANDIDATE" | "EMPLOYER" } } | null;
          updatedAt: string;
          unreadCount?: number;
        }>;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.conversations) {
        setError(payload.error ?? t("errorLoadConversations"));
        return;
      }

      const intlLocale = locale === "he" ? "he-IL" : "en-GB";
      const formatter = new Intl.DateTimeFormat(intlLocale, {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      const mapped = payload.conversations.map((conversation) => {
        const hidden = Boolean(conversation.employer.identityHidden);
        const label = hidden
          ? ""
          : conversation.employer.companyName || conversation.employer.fullName;
        const jobTitle = conversation.job?.title ?? t("generalConversation");
        return {
          id: conversation.id,
          employer: label,
          employerLogoUrl: hidden ? null : conversation.employer.logoUrl ?? null,
          employerIdentityHidden: hidden,
          role: jobTitle,
          jobId: conversation.job?.id ?? null,
          preview: conversation.lastMessage?.body ?? t("noMessagesYet"),
          unreadCount: Math.max(0, conversation.unreadCount ?? 0),
          updatedAt: formatter.format(new Date(conversation.updatedAt)),
        };
      });

      setThreads((prev) => (append ? [...prev, ...mapped] : mapped));
      setConversationsHasMore(Boolean(payload.hasMore));
      setConversationsPage(pageNum);

      if (!append) {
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
      }
    } catch {
      setError(t("errorNetworkConversations"));
    } finally {
      if (append) {
        setLoadingMoreConversations(false);
      } else if (!opts?.quiet) {
        setThreadsLoading(false);
      }
    }
  }, [locale, router, t]);

  const handleLoadMoreConversations = useCallback(() => {
    void fetchConversations(conversationsPage + 1, true);
  }, [fetchConversations, conversationsPage]);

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
        setError(payload.error ?? t("errorLoadMessages"));
        return;
      }

      const intlLocale = locale === "he" ? "he-IL" : "en-GB";
      const timeFormatter = new Intl.DateTimeFormat(intlLocale, {
        hour: "2-digit",
        minute: "2-digit",
      });

      const fromApi = payload.messages.map((message) => ({
        id: message.id,
        from: (message.sender.role === "CANDIDATE" ? "candidate" : "employer") as "candidate" | "employer",
        body: message.body,
        at: timeFormatter.format(new Date(message.createdAt)),
        createdAt: message.createdAt,
      }));

      setMessages((prev) => {
        const sameConversation = messageConversationIdRef.current === conversationId;
        messageConversationIdRef.current = conversationId;
        return sameConversation
          ? mergeServerWithPendingMessages(fromApi, prev)
          : fromApi;
      });
      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === conversationId ? { ...thread, unreadCount: 0 } : thread,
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
    void fetchConversations(1, false);
  }, [fetchConversations]);

  useEffect(() => {
    if (!candidateId) return;
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel(`conversation-list-candidate:${candidateId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "Conversation",
          filter: `candidateId=eq.${candidateId}`,
        },
        () => {
          void fetchConversations(1, false, { quiet: true });
        },
      )
      .subscribe();
    conversationListChannelRef.current = channel;
    return () => {
      void supabase.removeChannel(channel);
      conversationListChannelRef.current = null;
    };
  }, [candidateId, fetchConversations]);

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

  useEffect(() => {
    if (!jobModalOpen || !jobModalJobId) {
      setJobModalDetails(null);
      return;
    }
    let active = true;
    setJobModalLoading(true);
    fetch(`/api/jobs/${jobModalJobId}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: { error?: string; job?: Record<string, unknown> }) => {
        if (!active) return;
        setJobModalLoading(false);
        if (payload.job) {
          setJobModalDetails(payload.job as Record<string, unknown>);
        } else {
          setJobModalDetails(null);
        }
      })
      .catch(() => {
        if (active) setJobModalLoading(false);
        setJobModalDetails(null);
      });
    return () => {
      active = false;
    };
  }, [jobModalOpen, jobModalJobId]);

  const visibleThreads = useMemo(() => {

    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) =>
      `${thread.employer} ${thread.role} ${thread.preview}`.toLowerCase().includes(q),
    );
  }, [threads, search]);

  const unreadCount = useMemo(
    () => threads.filter((thread) => thread.unreadCount > 0).length,
    [threads],
  );

  const selectedThread = visibleThreads.find((thread) => thread.id === selectedId) ?? visibleThreads[0];

  const dateGroups = useMemo(
    () => (messages.length ? groupMessagesByDate(messages, formatMessageDateLabel) : []),
    [messages, formatMessageDateLabel],
  );

  const toggleDateGroup = useCallback((dateKey: string) => {
    setCollapsedDateKeys((prev) => {
      const next = new Set(prev);
      if (next.has(dateKey)) next.delete(dateKey);
      else next.add(dateKey);
      return next;
    });
  }, []);

  const selectThread = (id: string) => {
    setSelectedId(id);
    setThreads((prev) => prev.map((thread) => (thread.id === id ? { ...thread, unreadCount: 0 } : thread)));
  };

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = messagesScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
      setShowScrollToBottom(false);
    }
  }, []);

  useEffect(() => {
    if (scrollToBottomTrigger > 0) scrollToBottom("smooth");
  }, [scrollToBottomTrigger, scrollToBottom]);

  const checkAtBottom = useCallback(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const threshold = 80;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
    setShowScrollToBottom(!atBottom);
  }, []);

  useEffect(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    checkAtBottom();
    el.addEventListener("scroll", checkAtBottom);
    const ro = new ResizeObserver(checkAtBottom);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", checkAtBottom);
      ro.disconnect();
    };
  }, [selectedId, messages.length, checkAtBottom]);

  useEffect(() => {
    if (!showEmojiPicker) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerContainerRef.current && !emojiPickerContainerRef.current.contains(e.target as Node)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showEmojiPicker]);

  const sendMessage = async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    if (!canSendMessages) {
      setError(t("employerInitiated"));
      return;
    }
    const body = draft.trim();
    if (!body || !selectedThread) return;

    setError("");

    const tempId = `temp-${Date.now()}`;
    const intlLocale = locale === "he" ? "he-IL" : "en-GB";
    const timeFormatter = new Intl.DateTimeFormat(intlLocale, {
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
        createdAt: new Date().toISOString(),
      },
    ]);

    const originalDraft = body;
    setDraft("");
    setScrollToBottomTrigger((n) => n + 1);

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
        setError(payload.error ?? t("errorSendMessage"));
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
      setError(t("errorNetworkSend"));
      setMessages((prev) => prev.filter((msg) => msg.id !== tempId));
      setDraft(originalDraft);
    }
  };

  return (
    <>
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
                <p className="text-sm font-semibold text-slate-800">
                  {t("threadsSidebar", { count: visibleThreads.length })}
                </p>
                <div className="relative mt-4">
                  <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-2 pl-4 pr-10 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                    placeholder={t("searchPlaceholder")}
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
                ) : threads.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F7FF]">
                      <Briefcase className="h-5 w-5 text-[#2146f5]" />
                    </div>
                    <p className="text-sm font-semibold text-slate-700">{t("noConversationsYet")}</p>
                    <p className="text-xs text-slate-500 leading-5 max-w-[260px]">{t("noConversationsSubtitle")}</p>
                  </div>
                ) : visibleThreads.length === 0 ? (
                  <div className="px-5 py-8 text-center text-sm text-slate-500">
                    {t("noSearchMatches")}
                  </div>
                ) : (
                  <>
                  {visibleThreads.map((thread) => (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => selectThread(thread.id)}
                      className={`flex w-full cursor-pointer items-start justify-between gap-3 px-5 py-4 text-right transition-colors duration-150 ${thread.id === selectedThread?.id
                        ? "bg-[#F5F7FF] hover:bg-[#EEF2FF]"
                        : "bg-white hover:bg-[#F5F7FF]"
                        }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {thread.employerIdentityHidden ? thread.role : thread.employer}
                        </p>
                        <p className="mt-1 text-xs text-slate-400 line-clamp-2">{thread.preview}</p>
                        <p className="mt-2 text-[11px] text-slate-400">{thread.updatedAt}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {thread.unreadCount > 0 ? (
                          <span className="mt-1 inline-flex min-h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold leading-none text-white">
                            {thread.unreadCount > 99 ? "99+" : thread.unreadCount}
                          </span>
                        ) : null}
                        {thread.employerIdentityHidden ? null : thread.employerLogoUrl ? (
                          <img
                            src={thread.employerLogoUrl}
                            alt=""
                            className="h-9 w-9 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] text-xs font-semibold text-slate-600">
                            {getInitials(thread.employer)}
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                  {!search.trim() ? (
                    <LoadMoreButton
                      onClick={handleLoadMoreConversations}
                      loading={loadingMoreConversations}
                      hasMore={conversationsHasMore}
                    />
                  ) : null}
                  </>
                )}
              </div>
            </aside>
            <div className="flex min-h-0 flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
              {selectedThread ? (
                <>
                  <div className="flex items-center gap-3 border-b border-[#EEF2FF] px-5 py-4">
                    {selectedThread.employerIdentityHidden ? null : selectedThread.employerLogoUrl ? (
                      <img
                        src={selectedThread.employerLogoUrl}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] text-sm font-semibold text-slate-600">
                        {getInitials(selectedThread.employer)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800">
                        {selectedThread.employerIdentityHidden ? selectedThread.role : selectedThread.employer}
                      </p>
                      {!selectedThread.employerIdentityHidden ? (
                        <p className="text-xs text-slate-400">{selectedThread.role}</p>
                      ) : null}
                    </div>
                    {selectedThread.jobId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setJobModalJobId(selectedThread.jobId);
                          setJobModalOpen(true);
                        }}
                        className="flex items-center gap-2 rounded-xl border border-[#E2E8FF] bg-[#F7F9FF] px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#EEF2FF] cursor-pointer"
                        aria-label={t("viewAppliedJob")}
                      >
                        <Briefcase className="h-4 w-4 text-[#2146f5]" />
                        {t("viewAppliedJob")}
                      </button>
                    ) : null}
                  </div>

                  <div
                    ref={messagesScrollRef}
                    className="flex-1 overflow-y-auto px-5 py-4 relative"
                  >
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
                        <>
                          {dateGroups.map(({ dateKey, label, messages: groupMessages }) => {
                            const isCollapsed = collapsedDateKeys.has(dateKey);
                            return (
                              <div key={dateKey} className="space-y-3">
                                <div className="sticky top-0 z-10 flex items-center gap-2 bg-transparent -mx-5 px-5 py-2">
                                  <div className="flex-1 h-px bg-[#E2E8FF]" />
                                  <button
                                    type="button"
                                    onClick={() => toggleDateGroup(dateKey)}
                                    className="flex items-center gap-1.5 rounded-full border border-[#E2E8FF] bg-[#F7F9FF] px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-[#EEF2FF] cursor-pointer shrink-0"
                                    aria-expanded={!isCollapsed}
                                  >
                                    {isCollapsed ? (
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                    <span>{label}</span>
                                  </button>
                                  <div className="flex-1 h-px bg-[#E2E8FF]" />
                                </div>
                                <div
                                  className="grid"
                                  style={{
                                    gridTemplateRows: isCollapsed ? "0fr" : "1fr",
                                    transition: "grid-template-rows 0.25s ease-out",
                                  }}
                                >
                                  <div className="min-h-0 overflow-hidden">
                                    <div className="space-y-3 pt-1">
                                      {groupMessages.map((message) => (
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
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                    {showScrollToBottom && (
                      <button
                        type="button"
                        onClick={() => scrollToBottom("smooth")}
                        className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-md border border-slate-200 hover:bg-slate-50 cursor-pointer h-9 w-9"
                        aria-label={t("scrollToBottom")}
                      >
                        <ChevronDown className="h-5 w-5" />
                      </button>
                    )}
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
                            placeholder={t("inputPlaceholder")}
                          />
                          <div ref={emojiPickerContainerRef} className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowEmojiPicker((prev) => !prev)}
                              className={`flex h-8 w-8 items-center justify-center rounded-full cursor-pointer ${showEmojiPicker ? "bg-[#E2E8FF] text-[#2146f5]" : "text-slate-500 hover:bg-slate-100"}`}
                              aria-label={t("pickEmoji")}
                              aria-expanded={showEmojiPicker}
                            >
                              <Smile className="h-5 w-5" />
                            </button>
                            <div className="absolute bottom-full left-0 mb-2 z-20">
                              {showEmojiPicker && (
                                <EmojiPicker
                                  theme={undefined}
                                  width={320}
                                  height={400}
                                  onEmojiClick={(data) => {
                                    setDraft((prev) => prev + data.emoji);
                                  }}
                                />
                              )}
                            </div>
                            <button
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2146f5] text-white cursor-pointer"
                              type="submit"
                              aria-label={t("sendMessage")}
                            >
                              <ArrowLeft className="h-4 w-4" />
                            </button>
                          </div>
                        </form>
                      </>
                    ) : (
                      <div className="rounded-xl border border-[#E2E8FF] bg-[#F7F9FF] px-4 py-3 text-sm text-slate-600">
                        {t("employerInitiated")}
                      </div>
                    )}
                  </div>
                </>
              ) : threadsLoading ? (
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
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F7FF]">
                    <Briefcase className="h-6 w-6 text-[#2146f5]" />
                  </div>
                  <p className="text-base font-semibold text-slate-700">
                    {threads.length === 0 ? t("noConversationsYet") : t("noConversationSelected")}
                  </p>
                  {threads.length === 0 ? (
                    <p className="text-sm text-slate-500 leading-6 max-w-[360px]">
                      {t("noConversationsSubtitle")}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </section>
      </CandidateDashboardShell>

      {jobModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => { setJobModalOpen(false); setJobModalJobId(null); setJobModalDetails(null); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="job-modal-title"
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 id="job-modal-title" className="text-lg font-semibold text-slate-900">
                {t("modalTitle")}
              </h2>
              <button
                type="button"
                onClick={() => { setJobModalOpen(false); setJobModalJobId(null); setJobModalDetails(null); }}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label={t("modalClose")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {jobModalLoading ? (
                <div className="space-y-6 animate-pulse">
                  <div>
                    <div className="h-3 w-16 rounded bg-slate-200 mb-2" />
                    <div className="h-5 w-3/4 rounded bg-slate-200" />
                  </div>
                  <div className="space-y-3">
                    <div className="h-3 w-20 rounded bg-slate-200" />
                    <div className="h-4 w-full rounded bg-slate-200" />
                    <div className="h-4 w-4/5 rounded bg-slate-200" />
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="h-14 rounded-xl bg-slate-200" />
                    <div className="h-14 rounded-xl bg-slate-200" />
                    <div className="h-14 rounded-xl bg-slate-200" />
                    <div className="h-14 rounded-xl bg-slate-200" />
                  </div>
                  <div>
                    <div className="h-3 w-24 rounded bg-slate-200 mb-2" />
                    <div className="h-4 w-full rounded bg-slate-200" />
                    <div className="h-4 w-2/3 rounded bg-slate-200 mt-2" />
                  </div>
                </div>
              ) : jobModalDetails ? (
                <AppliedJobModalContent
                  job={jobModalDetails}
                  optionLabel={optionLabel}
                  t={t}
                  translateLeadOrigin={translateLeadOrigin}
                  translateCustomerType={translateCustomerType}
                />
              ) : (
                <p className="text-sm text-slate-500 py-6">{t("jobLoadError")}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
