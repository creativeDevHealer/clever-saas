"use client";

import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Portals its children into the shell's toolbar slot
 * (`#dashboard-toolbar-slot`). Pages that used to pass `toolbar={...}` to the
 * dashboard shell now render this component instead — the shell itself lives
 * in the layout and persists across navigations, so the sidebar no longer
 * remounts on every page change.
 */
export default function DashboardToolbarSlot({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  // Layout effect (not a passive effect) so the portal target is resolved
  // and the toolbar is committed before the browser paints the new page —
  // avoids the toolbar popping in a frame after the page content.
  useLayoutEffect(() => {
    setTarget(document.getElementById("dashboard-toolbar-slot"));
  }, []);

  if (!target) return null;
  return createPortal(
    <div className="border-b border-slate-200 bg-white text-slate-900">{children}</div>,
    target,
  );
}
