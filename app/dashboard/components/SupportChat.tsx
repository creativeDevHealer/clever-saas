"use client";

import { Paperclip, Send2 } from "@/lib/iconsax";
import { Loader2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { getSupabaseClient } from "@/lib/supabase-client";

type Attachment = {
  name: string;
  url: string;
  path: string;
  size: number;
  mimeType: string;
};

type Message = {
  id: string;
  body: string;
  fromOperator: boolean;
  createdAt: string;
  attachments: Attachment[];
  sender: { id: string; fullName: string } | null;
};

type Thread = {
  id: string;
  messages: Message[];
  unreadForUser: number;
};

type Props = {
  mode: "user" | "operator";
  threadId?: string;
  operatorUserName?: string;
};

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(mimeType: string) {
  return mimeType.startsWith("image/");
}

export default function SupportChat({ mode, threadId, operatorUserName }: Props) {
  const t = useTranslations("supportChat");
  const locale = useLocale();
  const isRtl = locale === "he";
  const [thread, setThread] = useState<Thread | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const threadEndpoint =
    mode === "operator" && threadId
      ? `/api/admin/support/threads/${threadId}`
      : "/api/support/thread";
  const markReadEndpoint =
    mode === "operator" && threadId
      ? `/api/admin/support/threads/${threadId}`
      : "/api/support/thread";
  const sendEndpoint =
    mode === "operator" && threadId
      ? `/api/admin/support/threads/${threadId}/messages`
      : "/api/support/messages";

  const load = useCallback(async () => {
    try {
      const res = await fetch(threadEndpoint, { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as { thread: Thread };
      setThread(data.thread);
      try {
        await fetch(markReadEndpoint, { method: "PATCH" });
      } catch {
        // non-fatal
      }
    } catch {
      toast.error(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [threadEndpoint, markReadEndpoint, t]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  useEffect(() => {
    if (!thread?.id) return;
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel(`support-thread:${thread.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "SupportMessage",
          filter: `threadId=eq.${thread.id}`,
        },
        () => {
          void load();
        },
      )
      .subscribe();
    channelRef.current = channel;
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [thread?.id, load]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread?.messages.length]);

  const onPickFiles = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFilesSelected = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files || files.length === 0) return;
      setUploading(true);
      try {
        const uploaded: Attachment[] = [];
        for (const file of Array.from(files)) {
          const form = new FormData();
          form.append("file", file);
          const res = await fetch("/api/support/attachments", {
            method: "POST",
            body: form,
          });
          const payload = (await res.json().catch(() => null)) as
            | (Attachment & { error?: string })
            | null;
          if (!res.ok || !payload || payload.error) {
            toast.error(payload?.error ?? t("uploadFailed"));
            continue;
          }
          uploaded.push({
            name: payload.name,
            url: payload.url,
            path: payload.path,
            size: payload.size,
            mimeType: payload.mimeType,
          });
        }
        if (uploaded.length) {
          setPendingAttachments((prev) => [...prev, ...uploaded]);
        }
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [t],
  );

  const removePendingAttachment = useCallback((path: string) => {
    setPendingAttachments((prev) => prev.filter((a) => a.path !== path));
  }, []);

  const send = useCallback(async () => {
    const body = draft.trim();
    if (!body && pendingAttachments.length === 0) return;
    setSending(true);
    try {
      const res = await fetch(sendEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, attachments: pendingAttachments }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(payload?.error ?? t("sendFailed"));
        return;
      }
      setDraft("");
      setPendingAttachments([]);
      await load();
    } catch {
      toast.error(t("sendFailed"));
    } finally {
      setSending(false);
    }
  }, [draft, pendingAttachments, sendEndpoint, t, load]);

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(isRtl ? "he-IL" : "en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "short",
      }),
    [isRtl],
  );

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  const messages = thread?.messages ?? [];

  return (
    <div className="flex h-full flex-col" dir={isRtl ? "rtl" : "ltr"}>
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF1FF] text-sm font-semibold text-[#2146f5]">
            CS
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {mode === "operator" ? operatorUserName ?? t("defaultOperatorHeader") : t("headerTitle")}
            </p>
            <p className="text-xs text-slate-500">{t("headerSubtitle")}</p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="text-sm font-semibold text-slate-900">{t("emptyTitle")}</p>
            <p className="max-w-md text-xs text-slate-500">{t("emptyBody")}</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {messages.map((msg) => {
              const alignRight =
                (mode === "user" && !msg.fromOperator) || (mode === "operator" && msg.fromOperator);
              return (
                <li
                  key={msg.id}
                  className={`flex ${alignRight ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                      alignRight
                        ? "bg-[#2146f5] text-white"
                        : "bg-white text-slate-800 border border-slate-200"
                    }`}
                  >
                    {msg.body ? (
                      <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                    ) : null}
                    {msg.attachments.length > 0 ? (
                      <div className="mt-2 flex flex-col gap-1.5">
                        {msg.attachments.map((att) => (
                          <a
                            key={att.path || att.url}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition ${
                              alignRight
                                ? "bg-white/15 hover:bg-white/25"
                                : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                            }`}
                          >
                            {isImage(att.mimeType) ? (
                              <img
                                src={att.url}
                                alt={att.name}
                                className="max-h-20 rounded"
                              />
                            ) : (
                              <>
                                <Paperclip className="h-3.5 w-3.5 shrink-0" />
                                <span className="flex-1 truncate">{att.name}</span>
                                <span className="shrink-0 opacity-70">
                                  {formatBytes(att.size)}
                                </span>
                              </>
                            )}
                          </a>
                        ))}
                      </div>
                    ) : null}
                    <p
                      className={`mt-1 text-[10px] ${
                        alignRight ? "text-white/70" : "text-slate-400"
                      }`}
                    >
                      {dateFormatter.format(new Date(msg.createdAt))}
                    </p>
                  </div>
                </li>
              );
            })}
            <div ref={messagesEndRef} />
          </ul>
        )}
      </div>

      <div className="border-t border-slate-200 bg-white px-6 py-4">
        {pendingAttachments.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {pendingAttachments.map((att) => (
              <span
                key={att.path}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700"
              >
                <Paperclip className="h-3 w-3" />
                <span className="max-w-[180px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => removePendingAttachment(att.path)}
                  className="rounded-full p-0.5 text-slate-500 transition hover:bg-slate-200 cursor-pointer"
                  aria-label="remove attachment"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,image/*,.doc,.docx,.txt"
            onChange={onFilesSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={onPickFiles}
            disabled={uploading}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            aria-label={t("attachmentButton")}
            title={t("attachmentButton")}
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
          </button>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            placeholder={t("inputPlaceholder")}
            className="min-h-[40px] max-h-40 flex-1 resize-none rounded-2xl border border-slate-200 bg-[#F6F8FC] px-4 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={sending || (!draft.trim() && pendingAttachments.length === 0)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#2146f5] px-5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send2 className="h-4 w-4" />}
            {t("sendButton")}
          </button>
        </div>
      </div>
    </div>
  );
}
