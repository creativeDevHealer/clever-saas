"use client";

/**
 * Shared "jump to the place where I complete this item" behaviour for the
 * profile-completion widgets and the required-fields guide.
 *
 * - Smooth-scrolls the target into view (instant when the user prefers
 *   reduced motion).
 * - Briefly flashes an outline around it so the eye lands on the right spot.
 *   Uses inline styles so it never fights with the element's own Tailwind
 *   ring / border classes.
 * - Optionally focuses the element's main control (`[data-profile-focus]`
 *   first, else the first button / input inside it).
 */

/** Candidate profile page with the missing-required-fields guide open. */
export const PROFILE_REQUIRED_GUIDE_HREF = "/dashboard/candidate/profile?guide=required";

const FLASH_COLOR = "rgba(33, 70, 245, 0.55)";
const FLASH_COLOR_FADED = "rgba(33, 70, 245, 0)";

const activeFlashes = new WeakMap<HTMLElement, number[]>();

function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function flashHighlight(el: HTMLElement, durationMs = 1600) {
  // Restart cleanly if the same element is flashed twice in a row.
  const pending = activeFlashes.get(el);
  if (pending) pending.forEach((id) => window.clearTimeout(id));

  const prevTransition = el.dataset.flashPrevTransition ?? el.style.transition;
  el.dataset.flashPrevTransition = prevTransition;

  el.style.transition = [prevTransition, "outline-color 500ms ease"].filter(Boolean).join(", ");
  el.style.outline = `3px solid ${FLASH_COLOR}`;
  el.style.outlineOffset = "4px";

  const fadeId = window.setTimeout(() => {
    el.style.outlineColor = FLASH_COLOR_FADED;
  }, durationMs);
  const clearId = window.setTimeout(() => {
    el.style.outline = "";
    el.style.outlineOffset = "";
    el.style.transition = el.dataset.flashPrevTransition ?? "";
    delete el.dataset.flashPrevTransition;
    activeFlashes.delete(el);
  }, durationMs + 550);
  activeFlashes.set(el, [fadeId, clearId]);
}

type ScrollOptions = {
  /** Where to align the element in the viewport. Defaults to "start". */
  block?: ScrollLogicalPosition;
  /** Focus the element's main control once scrolling has settled. */
  focus?: boolean;
};

/**
 * Scrolls to `#id`, flashes it and (optionally) focuses its main control.
 * Returns false when the element is not in the DOM (yet).
 */
export function scrollToProfileTarget(id: string, options: ScrollOptions = {}): boolean {
  if (typeof document === "undefined" || !id) return false;
  const el = document.getElementById(id);
  if (!el) return false;

  const reduced = prefersReducedMotion();
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: options.block ?? "start" });
  flashHighlight(el);

  if (options.focus) {
    window.setTimeout(
      () => {
        const target =
          el.querySelector<HTMLElement>("[data-profile-focus]") ??
          el.querySelector<HTMLElement>(
            "button:not([disabled]), input:not([disabled]):not([type='hidden']):not([type='file']), textarea:not([disabled])",
          );
        target?.focus({ preventScroll: true });
      },
      reduced ? 0 : 450,
    );
  }
  return true;
}

/**
 * Splits "/path?query#hash" and returns the hash (without "#") when the
 * href points at the page the user is already on — so callers can scroll
 * in place instead of doing a router navigation.
 */
export function samePageHash(href: string, pathname: string): string | null {
  const hashIndex = href.indexOf("#");
  if (hashIndex === -1) return null;
  const pathPart = href.slice(0, hashIndex).split("?")[0];
  if (pathPart && pathPart !== pathname) return null;
  return href.slice(hashIndex + 1) || null;
}
