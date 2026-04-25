"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

type Ctx = {
  open: boolean;
  setOpen: (next: boolean) => void;
  openNav: () => void;
  closeNav: () => void;
  toggleNav: () => void;
};

const MobileNavCtx = createContext<Ctx | null>(null);

/**
 * Tracks the open state of the mobile sidebar drawer for the dashboard
 * shell. Auto-closes whenever the route changes so the drawer doesn't
 * stay covering the next page after a nav-item click.
 */
export function MobileNavProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close on route change.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Lock background scroll while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const value = useMemo<Ctx>(
    () => ({
      open,
      setOpen,
      openNav: () => setOpen(true),
      closeNav: () => setOpen(false),
      toggleNav: () => setOpen((prev) => !prev),
    }),
    [open],
  );

  return <MobileNavCtx.Provider value={value}>{children}</MobileNavCtx.Provider>;
}

/**
 * Returns the mobile-nav controls. Returns a no-op fallback if the
 * provider isn't present (e.g. in places outside the dashboard shell)
 * so the hook is safe to call unconditionally.
 */
export function useMobileNav(): Ctx {
  const ctx = useContext(MobileNavCtx);
  return (
    ctx ?? {
      open: false,
      setOpen: () => {},
      openNav: () => {},
      closeNav: () => {},
      toggleNav: () => {},
    }
  );
}
