"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Send, X } from "lucide-react";

export type EmployerMessageComposerModalProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  candidateName: string;
  onSend: (message: string) => Promise<void>;
};

export default function EmployerMessageComposerModal({
  open,
  onClose,
  title,
  candidateName,
  onSend,
}: EmployerMessageComposerModalProps) {
  const t = useTranslations("employerMessageComposer");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const displayTitle = title ?? t("title");

  useEffect(() => {
    if (!open) return;
    setMessage("");
    setSending(false);
  }, [open]);

  const canSend = useMemo(() => message.trim().length > 0 && !sending, [message, sending]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4"
      onClick={() => {
        if (sending) return;
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-slate-900">{displayTitle}</h3>
            <p className="mt-0.5 truncate text-xs text-slate-500">{candidateName}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (sending) return;
              onClose();
            }}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label={t("closeAria")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-4">
          <label className="block text-xs font-semibold text-slate-700">{t("messageLabel")}</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("placeholder", { name: candidateName })}
            rows={6}
            className="mt-2 w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-300 focus:ring-2 focus:ring-slate-200"
            disabled={sending}
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/40 px-5 py-4">
          <button
            type="button"
            onClick={() => {
              if (sending) return;
              onClose();
            }}
            className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            disabled={sending}
          >
            {t("cancel")}
          </button>

          <button
            type="button"
            onClick={async () => {
              if (!canSend) return;
              setSending(true);
              try {
                await onSend(message.trim());
                onClose();
              } finally {
                setSending(false);
              }
            }}
            disabled={!canSend}
            className="inline-flex w-20 justify-center items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <div className="flex items-center gap-2">
              {t("send")}
              <Send className="h-4 w-4" />
            </div>}
          </button>
        </div>
      </div>
    </div>
  );
}
