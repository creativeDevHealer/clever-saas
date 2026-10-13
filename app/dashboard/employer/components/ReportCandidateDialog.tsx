"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Warning2 } from "@/lib/iconsax";
import { Loader2, X } from "lucide-react";

type Props = {
  open: boolean;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (reason: string, details: string | null) => void;
};

/**
 * Report-a-candidate modal — replaces the native `window.prompt` flow.
 * Renders a styled dialog with a required reason and optional details
 * textarea. Submits via the parent's handler.
 */
export default function ReportCandidateDialog({
  open,
  submitting,
  onCancel,
  onSubmit,
}: Props) {
  const t = useTranslations("employerSearch");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setDetails("");
      setMounted(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), 200);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onCancel();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, submitting, onCancel]);

  if (!mounted) return null;

  const trimmedReason = reason.trim();
  const canSubmit = trimmedReason.length > 0 && !submitting;

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-4 transition-opacity duration-200 ease-out ${visible ? "opacity-100" : "opacity-0"
        }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-candidate-dialog-title"
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <div
        className={`w-full max-w-md rounded-2xl bg-white p-6 shadow-xl transition-all duration-200 ease-out ${visible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-2"
          }`}
        dir="rtl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <Warning2 className="h-5 w-5" aria-hidden />
            </span>
            <h3
              id="report-candidate-dialog-title"
              className="text-lg font-semibold text-slate-900"
            >
              {t("reportDialogTitle")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            aria-label={t("reportDialogCancel")}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("reportDialogReasonLabel")}
              <span className="ms-1 text-rose-500" aria-hidden>*</span>
            </span>
            <textarea
              autoFocus
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t("reportDialogReasonPlaceholder")}
              className="mt-2 block w-full resize-y rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              {t("reportDialogDetailsLabel")}
            </span>
            <textarea
              rows={4}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder={t("reportDialogDetailsPlaceholder")}
              className="mt-2 block w-full resize-y rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </label>
        </div>

        {/* justify-end in RTL = actions on the LEFT, submit leftmost. */}
        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="h-10 rounded-full border border-slate-200 px-5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {t("reportDialogCancel")}
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onSubmit(trimmedReason, details.trim() || null)}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {t("reportDialogSubmit")}
          </button>
        </div>
      </div>
    </div>
  );
}
