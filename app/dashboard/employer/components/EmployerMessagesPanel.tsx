import { ArrowLeft, Search, Smile, User } from "lucide-react";

export type ThreadMessage = {
  id: string;
  from: "candidate" | "employer";
  body: string;
  at: string;
};

export type EmployerThread = {
  id: string;
  candidateId: string;
  candidateName: string;
  candidateProfilePictureUrl?: string | null;
  role: string;
  preview: string;
  updatedAt: string;
  unread: boolean;
  messages: ThreadMessage[];
};

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  if (chunks.length === 1) return chunks[0].slice(0, 1).toUpperCase();
  return `${chunks[0].slice(0, 1)}${chunks[chunks.length - 1].slice(0, 1)}`.toUpperCase();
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
  onViewCandidateProfile?: (candidateId: string) => void;
  userInitials?: string;
  threadsLoading?: boolean;
  messagesLoading?: boolean;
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
}: EmployerMessagesPanelProps) {
  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? threads[0];

  return (
    <section className="flex h-full flex-col overflow-hidden px-6 py-6">
      <div className="grid flex-1 min-h-0 gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="flex min-h-0 flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
          <div className="border-b border-[#EEF2FF] px-5 py-4">
            <p className="text-sm font-semibold text-slate-800">Threads {threads.length}</p>
            <div className="relative mt-4">
              <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={threadSearch}
                onChange={(event) => onSearchThread(event.target.value)}
                className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-2 pl-4 pr-10 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                placeholder="...Search messages"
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
            ) : (
              threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => onSelectThread(thread.id)}
                  className={`flex w-full items-start justify-between gap-3 px-5 py-4 text-right ${thread.id === activeThreadId ? "bg-[#F5F7FF]" : "bg-white"
                    }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{thread.candidateName}</p>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">{thread.preview}</p>
                    <p className="mt-2 text-[11px] text-slate-400">{thread.updatedAt}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {thread.unread ? <span className="mt-1 h-2 w-2 rounded-full bg-[#ff6b6b]" /> : null}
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
              ))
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
                    onClick={() => onViewCandidateProfile(activeThread.candidateId)}
                    className="flex items-center gap-2 rounded-xl border border-[#E2E8FF] bg-[#F7F9FF] px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#EEF2FF] cursor-pointer"
                    aria-label="View candidate profile"
                  >
                    <User className="h-4 w-4 text-[#2146f5]" />
                    View Candidate Profile
                  </button>
                ) : null}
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
                    activeThread.messages.map((message) => (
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
                    ))
                  )}
                </div>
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
          </div>
        </div>
      </div>
    </section>
  );
}
