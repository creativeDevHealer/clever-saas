"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";

/** Breathing room between the highlighted element and the cut-out edge. */
const SPOTLIGHT_PADDING = 8;
/** Distance between the cut-out and the tooltip. */
const TOOLTIP_GAP = 14;
/** Minimum distance the tooltip keeps from the viewport edges. */
const VIEWPORT_MARGIN = 12;
/** Matches Tailwind's `md` — below this the sidebar is a slide-in drawer. */
const DESKTOP_BREAKPOINT = 768;
const TOOLTIP_MAX_WIDTH = 320;
/** ~1s at 60fps: how long we wait for a target to mount (drawer animation). */
const TARGET_WAIT_FRAMES = 60;

type Rect = { top: number; left: number; width: number; height: number };

type Props = {
  /** `data-tour` value of the element to spotlight. */
  target: string;
  title: string;
  body: string;
  /** Zero-based index of the current step. */
  stepIndex: number;
  stepCount: number;
  onNext: () => void;
  onSkip: () => void;
};

function sameRect(a: Rect, b: Rect): boolean {
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Tracks the on-screen box of the step's target.
 *
 * Uses a rAF loop rather than scroll/resize listeners because the target can
 * also move for reasons no event reports — the mobile drawer sliding in, the
 * sidebar's own scroll container, layout settling after data loads. The loop
 * only runs while the tour is open and only re-renders when the box actually
 * moves. Returns `null` when the element never appears, which the caller
 * renders as a centred, spotlight-less tooltip.
 */
function useTargetRect(target: string): Rect | null {
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    let frame = 0;
    let missedFrames = 0;
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
      if (!el || el.offsetParent === null) {
        // Not mounted / hidden yet — keep looking for a while, then give up.
        missedFrames += 1;
        if (missedFrames === TARGET_WAIT_FRAMES) setRect(null);
        frame = requestAnimationFrame(measure);
        return;
      }
      missedFrames = 0;
      const box = el.getBoundingClientRect();
      const next: Rect = {
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
      };
      setRect((prev) => (prev && sameRect(prev, next) ? prev : next));
      frame = requestAnimationFrame(measure);
    };

    frame = requestAnimationFrame(measure);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [target]);

  // Bring the target into view when the step changes — the sidebar nav is its
  // own scroll container and later steps can sit below the fold on short screens.
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [target]);

  return rect;
}

/**
 * Places the tooltip beside the spotlight, then clamps it into the viewport.
 *
 * The dashboard is RTL with the sidebar pinned right, so on desktop we open to
 * the left of the highlighted item. On mobile the drawer eats most of the
 * width, so we drop below (or above) the target instead.
 */
function computeTooltipPosition(
  rect: Rect,
  tooltipWidth: number,
  tooltipHeight: number,
): { top: number; left: number } {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const canPlaceBeside = viewportWidth >= DESKTOP_BREAKPOINT;

  let top: number;
  let left: number;

  if (canPlaceBeside && rect.left - TOOLTIP_GAP - tooltipWidth >= VIEWPORT_MARGIN) {
    left = rect.left - SPOTLIGHT_PADDING - TOOLTIP_GAP - tooltipWidth;
    top = rect.top + rect.height / 2 - tooltipHeight / 2;
  } else if (
    canPlaceBeside &&
    rect.left + rect.width + TOOLTIP_GAP + tooltipWidth <= viewportWidth - VIEWPORT_MARGIN
  ) {
    left = rect.left + rect.width + SPOTLIGHT_PADDING + TOOLTIP_GAP;
    top = rect.top + rect.height / 2 - tooltipHeight / 2;
  } else if (
    rect.top + rect.height + TOOLTIP_GAP + tooltipHeight <=
    viewportHeight - VIEWPORT_MARGIN
  ) {
    top = rect.top + rect.height + SPOTLIGHT_PADDING + TOOLTIP_GAP;
    left = rect.left + rect.width - tooltipWidth;
  } else {
    top = rect.top - SPOTLIGHT_PADDING - TOOLTIP_GAP - tooltipHeight;
    left = rect.left + rect.width - tooltipWidth;
  }

  return {
    top: clamp(top, VIEWPORT_MARGIN, viewportHeight - tooltipHeight - VIEWPORT_MARGIN),
    left: clamp(left, VIEWPORT_MARGIN, viewportWidth - tooltipWidth - VIEWPORT_MARGIN),
  };
}

export default function ProductTourOverlay({
  target,
  title,
  body,
  stepIndex,
  stepCount,
  onNext,
  onSkip,
}: Props) {
  const t = useTranslations("productTour");
  const rect = useTargetRect(target);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [tooltipHeight, setTooltipHeight] = useState(0);
  const [tooltipWidth, setTooltipWidth] = useState(TOOLTIP_MAX_WIDTH);

  const isLastStep = stepIndex === stepCount - 1;

  // Measure the tooltip so it can be positioned relative to the spotlight
  // without guessing its height (the Hebrew copy wraps to 2–4 lines).
  useLayoutEffect(() => {
    const el = tooltipRef.current;
    if (!el) return;
    const measure = () => {
      setTooltipHeight(el.offsetHeight);
      setTooltipWidth(el.offsetWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [title, body]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onSkip();
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        // Let the focused button handle its own activation.
        if (document.activeElement instanceof HTMLButtonElement) return;
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onNext, onSkip]);

  // Safe to portal without a mounted guard: the overlay is only rendered once
  // the tour is `running`, which is client-only state, so it never renders on
  // the server or during hydration.
  const position =
    rect && tooltipHeight > 0
      ? computeTooltipPosition(rect, tooltipWidth, tooltipHeight)
      : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200]"
      role="dialog"
      aria-modal="true"
      aria-label={t("name")}
      dir="rtl"
    >
      {/* Click shield: covering the screen keeps everything behind the tour
          inert, since the tour is driven only by its own buttons. It also
          carries the dim when there is no spotlight to cast one. */}
      <div className={`absolute inset-0 ${rect ? "" : "bg-slate-950/70"}`} aria-hidden />

      {rect ? (
        // A single element does both jobs: the huge spread shadow dims the
        // whole screen while the element's own box stays clear, cutting a
        // hole around the highlighted item. The ring lives in the same
        // box-shadow list on purpose — Tailwind's `ring-*` is box-shadow
        // too, so an inline shadow would silently override it. The faint
        // fill is what makes the hole visible on the sidebar: its background
        // is the same near-black as the dim, so darkening around it alone
        // changes nothing there.
        <div
          className="pointer-events-none absolute rounded-xl transition-all duration-200 ease-out"
          style={{
            top: rect.top - SPOTLIGHT_PADDING,
            left: rect.left - SPOTLIGHT_PADDING,
            width: rect.width + SPOTLIGHT_PADDING * 2,
            height: rect.height + SPOTLIGHT_PADDING * 2,
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            boxShadow: [
              "0 0 0 2px #2146f5",
              "0 0 0 6px rgba(33, 70, 245, 0.35)",
              "0 0 0 9999px rgba(2, 6, 23, 0.7)",
            ].join(", "),
          }}
          aria-hidden
        />
      ) : null}

      <div
        ref={tooltipRef}
        className={`absolute rounded-2xl bg-white p-4 text-right shadow-[0_25px_60px_rgba(2,6,23,0.45)] ${
          position ? "transition-[top,left] duration-200 ease-out" : ""
        }`}
        style={{
          width: `min(${TOOLTIP_MAX_WIDTH}px, calc(100vw - ${VIEWPORT_MARGIN * 2}px))`,
          ...(position
            ? { top: position.top, left: position.left }
            : {
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                // Hide the first paint of a spotlighted step until we know
                // where it goes, so it doesn't flash in the middle first.
                visibility: rect ? ("hidden" as const) : ("visible" as const),
              }),
        }}
      >
        {/* PRD §1.1 — the tour carries its name on every step, so a user who
            re-opens it from the Help icon sees what they launched. */}
        <div className="flex items-center justify-between gap-2 text-[13px] font-medium text-slate-400">
          <span className="truncate">{t("name")}</span>
          <span className="shrink-0">
            {t("stepCounter", { current: stepIndex + 1, total: stepCount })}
          </span>
        </div>
        <h2 className="mt-1.5 text-lg font-semibold leading-snug text-slate-900">{title}</h2>
        <p className="mt-2 text-base leading-relaxed text-slate-600">{body}</p>

        {/* Actions sit on the left (the RTL inline-end), like every other
            dashboard popup. */}
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onSkip}
            className="rounded-lg px-2 py-1.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            {t("skip")}
          </button>
          <button
            type="button"
            onClick={onNext}
            autoFocus
            className="inline-flex h-9 items-center rounded-full bg-[#2146f5] px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
          >
            {isLastStep ? t("finish") : t("next")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
