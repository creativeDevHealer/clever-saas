"use client";

import { MessageQuestion } from "@/lib/iconsax";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  /** Plain text; wrap words in `**` to render them bold. */
  hint: string;
  className?: string;
};

const TOOLTIP_MAX_WIDTH_PX = 288;
const VIEWPORT_EDGE_GUTTER_PX = 12;
const ICON_GAP_PX = 8;

/**
 * Small "?" affordance with a styled tooltip on hover/focus/tap.
 *
 * The tooltip renders in a portal to `document.body` so it can't be
 * clipped or mis-anchored by ancestor `transform` / `overflow` rules
 * (common in modals with scale-based open animations — a transformed
 * ancestor turns `position: fixed` into a containing-block-scoped box).
 *
 * Sizing: the bubble shrink-wraps to its text (up to a max width that
 * fits the viewport), so short hints get a short bubble. We can't know
 * the rendered width until it's in the DOM, so positioning is a two
 * pass dance: render invisibly, measure the real width, then clamp the
 * horizontal anchor to the viewport and reveal. RTL is handled
 * implicitly — clamping is direction-agnostic.
 */
export default function HelpHint({ hint, className }: Props) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxWidth: number } | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);

  useEffect(() => setMounted(true), []);

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const tip = tooltipRef.current;
    if (!trigger || !tip || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    // Cap width to the viewport (minus a gutter each side) as a concrete
    // pixel value. We compute it in JS rather than via a CSS min()/calc()
    // on the inline span — that combination has bitten us before where
    // the cap silently didn't apply and the bubble grew to one long
    // unwrapped line.
    const maxWidth = Math.min(TOOLTIP_MAX_WIDTH_PX, viewportWidth - VIEWPORT_EDGE_GUTTER_PX * 2);
    // Measure the bubble's real footprint (already bounded by maxWidth)
    // so the clamp uses the true width, not the cap.
    const tipRect = tip.getBoundingClientRect();
    const tipWidth = Math.min(tipRect.width, maxWidth);

    const spaceBelow = viewportHeight - rect.bottom;
    const placeBelow = spaceBelow > 120 || spaceBelow >= rect.top;
    const top = placeBelow
      ? rect.bottom + ICON_GAP_PX
      : Math.max(VIEWPORT_EDGE_GUTTER_PX, rect.top - ICON_GAP_PX - tipRect.height);

    const idealLeft = rect.left + rect.width / 2 - tipWidth / 2;
    const maxLeft = Math.max(
      VIEWPORT_EDGE_GUTTER_PX,
      viewportWidth - VIEWPORT_EDGE_GUTTER_PX - tipWidth,
    );
    const left = Math.max(VIEWPORT_EDGE_GUTTER_PX, Math.min(idealLeft, maxLeft));
    setPos({ top, left, maxWidth });
  }, []);

  // Measure + position once the tooltip is mounted, and keep it in sync
  // with scroll/resize while open.
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    computePosition();
    const onChange = () => computePosition();
    window.addEventListener("scroll", onChange, true);
    window.addEventListener("resize", onChange);
    return () => {
      window.removeEventListener("scroll", onChange, true);
      window.removeEventListener("resize", onChange);
    };
  }, [open, computePosition]);

  // Dismiss on outside pointer / Escape (so a tapped tooltip can be
  // closed on touch where there's no hover-out).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const trigger = triggerRef.current;
      if (trigger && trigger.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className={className}>
      <span
        ref={triggerRef}
        tabIndex={0}
        role="button"
        aria-label={hint.replaceAll("**", "")}
        aria-expanded={open}
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setOpen(false);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className="inline-flex h-5 w-5 cursor-help items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-[#2146f5]/40 hover:text-[#2146f5] focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
      >
        <MessageQuestion className="h-3 w-3" aria-hidden />
      </span>
      {mounted && open
        ? createPortal(
            <span
              ref={tooltipRef}
              role="tooltip"
              dir="auto"
              className="pointer-events-none fixed z-[100] block w-max whitespace-pre-line rounded-xl bg-slate-900 px-3 py-2 text-[13px] font-medium leading-snug text-white shadow-lg"
              style={{
                top: pos ? `${pos.top}px` : "-9999px",
                left: pos ? `${pos.left}px` : "-9999px",
                // Concrete px cap (computed in JS). Falls back to the
                // constant pre-measurement so even the hidden first
                // render wraps instead of stretching to one long line.
                maxWidth: `${pos?.maxWidth ?? TOOLTIP_MAX_WIDTH_PX}px`,
                // Hide until measured to avoid a flash at the off-screen
                // pre-measurement coordinates.
                visibility: pos ? "visible" : "hidden",
              }}
            >
              {hint.split("**").map((part, index) =>
                index % 2 === 1 ? <strong key={index} className="font-bold">{part}</strong> : part,
              )}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
