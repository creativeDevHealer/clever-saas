"use client";

import { MessageQuestion } from "@/lib/iconsax";

type Props = {
  hint: string;
  className?: string;
};

/**
 * Small "?" affordance with a styled tooltip on hover/focus. CSS-only
 * — uses Tailwind's `group-hover` / `group-focus-within` so we don't
 * need a tooltip library.
 */
export default function HelpHint({ hint, className }: Props) {
  // Outer span carries the consumer's positioning (e.g. `absolute end-0`).
  // Keeping `relative` on a separate inner span avoids Tailwind v4's
  // alphabetical order issue where `relative` would otherwise override
  // an `absolute` passed via className.
  return (
    <span className={className}>
      <span className="group relative inline-flex">
        <span
          tabIndex={0}
          role="img"
          aria-label={hint}
          className="inline-flex h-5 w-5 cursor-help items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-[#2146f5]/40 hover:text-[#2146f5] focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
        >
          <MessageQuestion className="h-3 w-3" aria-hidden />
        </span>
        {/*
          Anchor the tooltip's right edge to the icon's right edge so it grows
          leftward (rather than centering and overflowing). Centering caused
          the right half to be clipped by parent `overflow-hidden` modals in
          RTL, hiding the start of Hebrew tooltip text.
        */}
        <span
          role="tooltip"
          className="pointer-events-none absolute right-0 top-full z-30 mt-2 hidden w-72 max-w-[80vw] whitespace-pre-line rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-medium leading-snug text-white shadow-lg group-hover:block group-focus-within:block"
        >
          {hint}
        </span>
      </span>
    </span>
  );
}
