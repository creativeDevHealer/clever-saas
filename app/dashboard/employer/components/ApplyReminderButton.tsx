"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { BellRing, Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  computeApplyReminderState,
  hoursUntil,
  type ApplyReminderState,
  type ApplyReminderSummary,
} from "@/lib/apply-reminder-rules";

import type { EmployerPosting } from "./ads-types";

type Props = {
  posting: Pick<EmployerPosting, "id" | "status" | "publishedAt" | "applyReminder">;
};

type DialogKind = "too_early" | "confirm" | null;

/** Window event fired after a send attempt returned the job's new reminder
 *  state, so the "My jobs" page can keep its (cached) job list in sync. */
export const APPLY_REMINDER_SENT_EVENT = "clever-apply-reminder-sent";
export type ApplyReminderSentDetail = { jobId: string; summary: ApplyReminderSummary };

/**
 * Popup rendered into document.body — the job card is transformed on
 * hover, which would otherwise trap `position: fixed`. React events still
 * bubble through portals to the card, so the root stops click/keydown
 * propagation to keep the card from opening the posting view.
 */
function ReminderDialog({
  open,
  onClose,
  title,
  children,
  actions,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  actions: ReactNode;
  busy?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, busy, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(event) => {
        event.stopPropagation();
        if (!busy) onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div
        dir="rtl"
        className="w-full max-w-[440px] rounded-2xl bg-white p-6 text-right shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        {title ? (
          <h3 className="flex items-center gap-1.5 text-lg font-semibold text-slate-900">{title}</h3>
        ) : null}
        <div className={`${title ? "mt-2" : ""} text-sm leading-6 text-slate-600`}>{children}</div>
        {/* justify-end in RTL = buttons on the LEFT; pass the primary
            action last so it ends up leftmost. */}
        <div className="mt-5 flex items-center justify-end gap-2">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}

export default function ApplyReminderButton({ posting }: Props) {
  const t = useTranslations("employerAds.applyReminder");
  // Summary returned by our own POST wins over the (possibly stale) prop.
  const [localSummary, setLocalSummary] = useState<ApplyReminderSummary | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Re-evaluate time-based states (24h unlock, 48h cooldown) every minute.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const summary = localSummary ?? posting.applyReminder ?? null;
  const state: ApplyReminderState = computeApplyReminderState(
    { isLive: posting.status === "live", publishedAt: posting.publishedAt, summary },
    now,
  );

  if (state.status === "not_live") return null;

  const disabled = state.status === "cooldown" || state.status === "exhausted";
  let label: string;
  if (sending) label = t("sending");
  else if (state.status === "exhausted")
    label = t("exhausted", { sent: state.freeSentCount, limit: state.freeLimit });
  else if (state.status === "cooldown")
    label = t("cooldown", { hours: hoursUntil(state.availableAt, now) });
  else label = t("button");

  const onClick = () => {
    if (disabled || sending) return;
    setDialog(state.status === "too_early" ? "too_early" : "confirm");
  };

  const send = async () => {
    if (sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(posting.id)}/apply-reminder`, {
        method: "POST",
      });
      const payload = (await res.json().catch(() => null)) as {
        recipientCount?: number;
        state?: ApplyReminderState;
        error?: string;
      } | null;

      if (payload?.state) {
        const nextSummary: ApplyReminderSummary = {
          sentCount: payload.state.sentCount,
          freeSentCount: payload.state.freeSentCount,
          lastSentAt: payload.state.lastSentAt,
        };
        setLocalSummary(nextSummary);
        setNow(Date.now());
        window.dispatchEvent(
          new CustomEvent<ApplyReminderSentDetail>(APPLY_REMINDER_SENT_EVENT, {
            detail: { jobId: posting.id, summary: nextSummary },
          }),
        );
      }

      if (!res.ok) {
        toast.error(res.status === 409 ? t("toastUnavailable") : t("toastFailed"));
        setDialog(null);
        return;
      }

      const count = payload?.recipientCount ?? 0;
      if (count === 0) toast.info(t("toastNoRecipients"));
      else if (count === 1) toast.success(t("toastSentOne"));
      else toast.success(t("toastSent", { count }));
      setDialog(null);
    } catch {
      toast.error(t("toastFailed"));
    } finally {
      setSending(false);
    }
  };

  const showUsage = state.sentCount > 0 && state.status !== "exhausted";

  return (
    <div
      className="w-full"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || sending}
        aria-disabled={disabled || sending}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
            : "cursor-pointer border-[#2146f5] bg-white text-[#2146f5] hover:bg-[#EEF1FF]"
        }`}
      >
        {sending ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
        ) : (
          <BellRing className="h-4 w-4 shrink-0" aria-hidden />
        )}
        {label}
      </button>
      {showUsage ? (
        <p className="mt-1 text-center text-[11px] text-slate-400">
          {t("sentCount", { sent: state.freeSentCount, limit: state.freeLimit })}
        </p>
      ) : null}

      <ReminderDialog
        open={dialog === "too_early"}
        onClose={() => setDialog(null)}
        actions={
          <button
            type="button"
            onClick={() => setDialog(null)}
            className="h-10 cursor-pointer rounded-full bg-[#2146f5] px-6 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
          >
            {t("tooEarlyClose")}
          </button>
        }
      >
        <p className="text-base text-slate-700">{t("tooEarlyBody")}</p>
      </ReminderDialog>

      <ReminderDialog
        open={dialog === "confirm"}
        onClose={() => setDialog(null)}
        busy={sending}
        title={
          <>
            {t("confirmTitle")}
            <Heart className="h-5 w-5 fill-red-500 text-red-500" aria-hidden />
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setDialog(null)}
              disabled={sending}
              className="h-10 cursor-pointer rounded-full border border-slate-200 px-5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {t("confirmClose")}
            </button>
            <button
              type="button"
              onClick={() => void send()}
              disabled={sending}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#2146f5] px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {t("confirmSend")}
            </button>
          </>
        }
      >
        <p>{t("confirmBody")}</p>
      </ReminderDialog>
    </div>
  );
}
