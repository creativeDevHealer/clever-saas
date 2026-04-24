"use client";

import { useMemo } from "react";

import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  type WhatsAppMessageContext,
} from "@/lib/whatsapp";

const WhatsAppIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.272-.099-.47-.148-.669.15-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.496.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.58-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.077 4.487.71.306 1.263.489 1.694.626.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

type Props = {
  /** Candidate's phone in any format — local Israeli or international E.164. */
  phone: string | null | undefined;
  /** Context that drives the prefilled message template. */
  context: WhatsAppMessageContext;
  /** Shown alongside the icon. Defaults to "WhatsApp". */
  label?: string;
  className?: string;
};

/**
 * Opens WhatsApp with a context-aware prefilled message in a new tab.
 * Renders nothing if the phone is missing or unparsable — callers should
 * have already gated visibility by the privacy rules (post-apply only or
 * paid DB search).
 */
export default function WhatsAppButton({ phone, context, label, className }: Props) {
  const url = useMemo(
    () => buildWhatsAppUrl(phone, buildWhatsAppMessage(context)),
    [phone, context],
  );

  if (!url) return null;

  const handleClick = () => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={
        className ??
        "inline-flex h-9 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
      }
    >
      <WhatsAppIcon className="h-4 w-4" />
      {label ?? "WhatsApp"}
    </button>
  );
}
