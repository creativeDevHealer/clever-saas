"use client";

import { useEffect, useRef } from "react";

/**
 * Make a modal / drawer respond to the device Back button (or browser
 * Back) by closing itself instead of navigating the underlying page.
 *
 * Why this is needed: Android's hardware Back triggers a `popstate` on
 * the browser. If a modal is purely React state (no history entry of
 * its own), Back unwinds the actual page navigation — which on lists
 * we open modals from means "go back to whatever you were on before
 * this list", not "close this modal". The result is the user gets
 * yanked two screens away from where they expected to land.
 *
 * The fix: when the modal opens we push a history entry tagged with a
 * sentinel. While the modal is open we listen for `popstate`; when it
 * fires our `onClose` runs and the page itself doesn't navigate. When
 * the user closes the modal from the UI we call `history.back()` to
 * unwind our own entry so the URL history stays clean.
 *
 * Returns a `requestClose` callback that callers should use on their
 * close buttons / backdrop clicks so the history entry is consumed
 * symmetrically with the popstate flow.
 */
export function useHistoryBackToClose(
  open: boolean,
  onClose: () => void,
): { requestClose: () => void } {
  // Track whether we currently own a pushed history entry, so we know
  // whether the next popstate is "our" back-press or something else
  // entirely (e.g. user pressed Back twice quickly).
  const ownEntryRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    if (typeof window === "undefined") return;

    // Push a sentinel state — we don't change the URL, just give
    // ourselves an entry to consume on Back.
    window.history.pushState({ __cleverModal: true }, "");
    ownEntryRef.current = true;

    const handlePopState = () => {
      // The browser already unwound our entry by the time this fires;
      // just flip the modal closed without trying to call history.back
      // again.
      ownEntryRef.current = false;
      onCloseRef.current();
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      // If the modal was closed for any reason other than popstate
      // (parent unmounted, manual setState, etc.) and we still own the
      // entry, unwind it so the user's history stays clean.
      if (ownEntryRef.current) {
        ownEntryRef.current = false;
        // Defer so React's commit cycle has finished — calling back()
        // synchronously inside an effect cleanup can race with a
        // pending navigation in some browsers.
        queueMicrotask(() => {
          try {
            window.history.back();
          } catch {
            /* ignore */
          }
        });
      }
    };
  }, [open]);

  const requestClose = () => {
    if (typeof window !== "undefined" && ownEntryRef.current) {
      // Trigger the popstate path so the history entry is unwound and
      // the popstate listener performs the close. This keeps both the
      // device-back path and the UI-close path going through one
      // canonical close.
      window.history.back();
      return;
    }
    onCloseRef.current();
  };

  return { requestClose };
}
