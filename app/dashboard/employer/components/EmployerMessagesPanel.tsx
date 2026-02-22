import { ArrowLeft, MoreHorizontal, Search, Smile, Star } from "lucide-react";

export type ThreadMessage = {
  id: string;
  from: "candidate" | "employer";
  body: string;
  at: string;
};

export type EmployerThread = {
  id: string;
  candidateName: string;
  role: string;
  preview: string;
  updatedAt: string;
  unread: boolean;
  messages: ThreadMessage[];
};

type EmployerMessagesPanelProps = {
  threads: EmployerThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onSearchThread: (value: string) => void;
  threadSearch: string;
  draftMessage: string;
  onDraftMessageChange: (value: string) => void;
  onSendMessage: () => void;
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
}: EmployerMessagesPanelProps) {
  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? threads[0];

  return (
    <section className="h-full px-6 py-6">
      <div className="grid h-full min-h-[560px] gap-6 lg:grid-cols-[1fr_320px]" dir="ltr">
        <div className="flex h-full min-h-[520px] flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between border-b border-[#EEF2FF] px-5 py-4">
            <div className="flex items-center gap-3">
              <button
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8FF] text-slate-500"
                type="button"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              <button
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8FF] text-slate-500"
                type="button"
              >
                <Star className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3" dir="rtl">
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-800">{activeThread.candidateName}</p>
                <p className="text-xs text-slate-400">{activeThread.role}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff]" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <div className="space-y-3">
              {activeThread.messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.from === "employer" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[65%] rounded-2xl px-4 py-2 text-sm ${
                      message.from === "employer"
                        ? "bg-[#2146f5] text-white"
                        : "bg-[#D7F7F4] text-[#0f8f7d]"
                    }`}
                    dir="rtl"
                  >
                    <p>{message.body}</p>
                    <p
                      className={`mt-1 text-[11px] ${
                        message.from === "employer" ? "text-white/70" : "text-[#0f8f7d]/70"
                      }`}
                    >
                      {message.at}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#EEF2FF] px-5 py-4">
            <div className="relative">
              <input
                value={draftMessage}
                onChange={(event) => onDraftMessageChange(event.target.value)}
                className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-3 pl-12 pr-11 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                placeholder="Type message..."
                dir="rtl"
              />
              <button
                className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#2146f5] text-white"
                type="button"
                onClick={onSendMessage}
                aria-label="Send message"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <Smile className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B7385]" />
            </div>
          </div>
        </div>

        <aside className="flex h-full min-h-[520px] flex-col rounded-2xl border border-[#E6ECFF] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]" dir="rtl">
          <div className="border-b border-[#EEF2FF] px-5 py-4">
            <p className="text-sm font-semibold text-slate-800">{threads.length} Threads</p>
            <div className="relative mt-4">
              <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={threadSearch}
                onChange={(event) => onSearchThread(event.target.value)}
                className="w-full rounded-full border border-[#E2E8FF] bg-[#F7F9FF] py-2 pl-4 pr-10 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
                placeholder="Search messages..."
                dir="rtl"
              />
            </div>
          </div>

          <div className="flex-1 divide-y divide-[#EEF2FF] overflow-y-auto">
            {threads.map((thread) => (
              <button
                key={thread.id}
                type="button"
                onClick={() => onSelectThread(thread.id)}
                className={`flex w-full items-start justify-between gap-3 px-5 py-4 text-right ${
                  thread.id === activeThreadId ? "bg-[#F5F7FF]" : "bg-white"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">{thread.candidateName}</p>
                  <p className="mt-1 text-xs text-slate-400">{thread.preview}</p>
                  <p className="mt-2 text-[11px] text-slate-400">{thread.updatedAt}</p>
                </div>
                <div className="flex items-center gap-2">
                  {thread.unread ? <span className="mt-1 h-2 w-2 rounded-full bg-[#ff6b6b]" /> : null}
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff]" />
                </div>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
