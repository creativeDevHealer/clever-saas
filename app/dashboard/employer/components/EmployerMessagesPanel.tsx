"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, ChevronDown, ChevronRight, Search, Smile, User } from "lucide-react";

import LoadMoreButton from "../../components/LoadMoreButton";

const EmojiPicker = dynamic(
  () => import("emoji-picker-react").then((mod) => mod.default),
  { ssr: false },
);

export type ThreadMessage = {
  id: string;
  from: "candidate" | "employer";
  body: string;
  at: string;
  createdAt: string;
};

export type EmployerThread = {
  id: string;
  candidateId: string;
  candidateName: string;
  candidateProfilePictureUrl?: string | null;
  jobId?: string | null;
  jobTitle?: string | null;
  role: string;
  preview: string;
  updatedAt: string;
  unreadCount: number;
  messages: ThreadMessage[];
};

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  return chunks[0].slice(0, 1).toUpperCase();
}

function getDateKey(iso: string): string {
  return iso.slice(0, 10);
}

function groupMessagesByDate(
  messages: ThreadMessage[],
  formatDateLabel: (iso: string) => string,
): { dateKey: string; label: string; messages: ThreadMessage[] }[] {
  const byDate = new Map<string, ThreadMessage[]>();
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

type EmployerMessagesPanelProps = {
  threads: EmployerThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onSearchThread: (value: string) => void;
  threadSearch: string;
  draftMessage: string;
  onDraftMessageChange: (value: string) => void;
  onSendMessage: () => void;
  onViewCandidateProfile?: (candidateId: string, jobId?: string | null, jobTitle?: string | null) => void;
  userInitials?: string;
  threadsLoading?: boolean;
  messagesLoading?: boolean;
  scrollToBottomTrigger?: number;
  threadsHasMore?: boolean;
  loadingMoreThreads?: boolean;
  onLoadMoreThreads?: () => void;
};

export default function EmployerMessagesPanel({
  threads,
  activeThreadId,
  onSelectThread,
  onSearchThread,
  threadSearch,
  draftMessage,
  onDraftMessageChange,
  onSendMessage,
  onViewCandidateProfile,
  userInitials = "U",
  threadsLoading = false,
  messagesLoading = false,
  scrollToBottomTrigger = 0,
  threadsHasMore = false,
  loadingMoreThreads = false,
  onLoadMoreThreads,
}: EmployerMessagesPanelProps) {
  const t = useTranslations("employerMessages");
  const locale = useLocale();
  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? threads[0];
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [collapsedDateKeys, setCollapsedDateKeys] = useState<Set<string>>(new Set());
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const emojiPickerContainerRef = useRef<HTMLDivElement>(null);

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

  const formatDateLabel = useCallback(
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

  const dateGroups = useMemo(
    () =>
      activeThread?.messages?.length
        ? groupMessagesByDate(activeThread.messages, formatDateLabel)
        : [],
    [activeThread, formatDateLabel],
  );

  const toggleDateGroup = useCallback((dateKey: string) => {
    setCollapsedDateKeys((prev) => {
      const next = new Set(prev);
      if (next.has(dateKey)) next.delete(dateKey);
      else next.add(dateKey);
      return next;
    });
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
      setShowScrollToBottom(false);
    }
  }, []);

  useEffect(() => {
    if (scrollToBottomTrigger > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- scrollToBottom updates scroll + visibility after send
      scrollToBottom("smooth");
    }
  }, [scrollToBottomTrigger, scrollToBottom]);

  const checkAtBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const threshold = 80;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
    setShowScrollToBottom(!atBottom);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    checkAtBottom();
    el.addEventListener("scroll", checkAtBottom);
    const ro = new ResizeObserver(checkAtBottom);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", checkAtBottom);
      ro.disconnect();
    };
  }, [activeThreadId, activeThread?.messages.length, checkAtBottom]);

  return (
    <section className="flex h-full flex-col overflow-hidden px-6 py-6">
      <div className="grid flex-1 min-h-0 gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="flex min-h-0 flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
          <div className="border-b border-[#EEF2FF] px-5 py-4">
            <p className="text-sm font-semibold text-slate-800">
              {t("threadsSidebar", { count: threads.length })}
            </p>
            <div className="relative mt-4">
              <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={threadSearch}
                onChange={(event) => onSearchThread(event.target.value)}
                className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-2 pl-4 pr-10 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                placeholder={t("searchPlaceholder")}
                dir="rtl"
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
              threadSearch.trim() ? (
                <div className="px-5 py-8 text-center text-sm text-slate-500">
                  {t("noSearchMatches")}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F7FF]">
                    <User className="h-5 w-5 text-[#2146f5]" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700">{t("noConversationsYet")}</p>
                  <p className="text-xs text-slate-500 leading-5 max-w-[260px]">{t("noConversationsSubtitle")}</p>
                </div>
              )
            ) : (
              <>
              {threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => onSelectThread(thread.id)}
                  className={`flex w-full cursor-pointer items-start justify-between gap-3 px-5 py-4 text-right transition-colors duration-150 ${thread.id === activeThreadId
                    ? "bg-[#F5F7FF] hover:bg-[#EEF2FF]"
                    : "bg-white hover:bg-[#F5F7FF]"
                    }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{thread.candidateName}</p>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">{thread.preview}</p>
                    <p className="mt-2 text-[11px] text-slate-400">{thread.updatedAt}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {thread.unreadCount > 0 ? (
                      <span className="mt-1 inline-flex min-h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold leading-none text-white">
                        {thread.unreadCount > 99 ? "99+" : thread.unreadCount}
                      </span>
                    ) : null}
                    {thread.candidateProfilePictureUrl ? (
                      <img
                        src={thread.candidateProfilePictureUrl}
                        alt=""
                        className="h-9 w-9 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] text-xs font-semibold text-slate-600">
                        {getInitials(thread.candidateName)}
                      </div>
                    )}
                  </div>
                </button>
              ))}
              {!threadSearch.trim() && onLoadMoreThreads ? (
                <LoadMoreButton
                  onClick={onLoadMoreThreads}
                  loading={loadingMoreThreads}
                  hasMore={threadsHasMore}
                  className="flex justify-center py-4"
                />
              ) : null}
              </>
            )}
          </div>
        </aside>

        <div className="flex min-h-0 flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
          {activeThread ? (
            <>
              <div className="flex items-center gap-3 border-b border-[#EEF2FF] px-5 py-4">
                {activeThread.candidateProfilePictureUrl ? (
                  <img
                    src={activeThread.candidateProfilePictureUrl}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] text-sm font-semibold text-slate-600">
                    {getInitials(activeThread.candidateName)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">{activeThread.candidateName}</p>
                  <p className="text-xs text-slate-400">{activeThread.role}</p>
                </div>
                {onViewCandidateProfile && activeThread.candidateId ? (
                  <button
                    type="button"
                    onClick={() =>
                      onViewCandidateProfile(
                        activeThread.candidateId,
                        activeThread.jobId ?? null,
                        activeThread.jobTitle ?? null,
                      )
                    }
                    className="flex items-center gap-2 rounded-xl border border-[#E2E8FF] bg-[#F7F9FF] px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#EEF2FF] cursor-pointer"
                    aria-label={t("viewCandidateProfileAria")}
                  >
                    <User className="h-4 w-4 text-[#2146f5]" />
                    {t("viewCandidateProfile")}
                  </button>
                ) : null}
              </div>

              <div
                ref={scrollContainerRef}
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
                                      className={`flex ${message.from === "employer" ? "justify-start" : "justify-end"
                                        }`}
                                    >
                                      <div
                                        className={`max-w-[65%] rounded-2xl px-4 py-2 text-sm ${message.from === "employer"
                                          ? "bg-[#E6ECFF] text-slate-700"
                                          : "bg-[#D7F7F4] text-[#0f8f7d]"
                                          }`}
                                      >
                                        <p>{message.body}</p>
                                        <p
                                          className={`mt-1 text-[11px] ${message.from === "employer" ? "text-slate-500" : "text-[#0f8f7d]/70"
                                            }`}
                                        >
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
                <User className="h-6 w-6 text-[#2146f5]" />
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

          {activeThread ? (
          <div className="relative border-t border-[#EEF2FF] px-5 py-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSendMessage();
              }}
              className="relative"
            >
              <input
                value={draftMessage}
                onChange={(event) => onDraftMessageChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    onSendMessage();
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
                        onDraftMessageChange(draftMessage + data.emoji);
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
          </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
