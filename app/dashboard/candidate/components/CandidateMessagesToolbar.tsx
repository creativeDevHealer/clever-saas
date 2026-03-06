"use client";

type CandidateMessagesToolbarProps = {
  totalThreads: number;
  unreadCount: number;
};

export default function CandidateMessagesToolbar({
  totalThreads,
  unreadCount,
}: CandidateMessagesToolbarProps) {
  return (
    <section className="space-y-4 px-6 py-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-start gap-4" dir="rtl">
        <div className="text-right">
          <p className="text-lg font-semibold">Messages ({totalThreads})</p>
          <p className="text-xs text-slate-500">Unread threads: {unreadCount}</p>
        </div>
      </div>

      <div
        className="rounded-2xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-right"
        dir="rtl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Conversation policy</p>
            <p className="text-xs text-slate-600">
              Keep all recruitment communication in-platform for complete activity history.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
