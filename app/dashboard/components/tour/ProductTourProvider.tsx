"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";

import { useMobileNav } from "../MobileNavContext";
import { useSession } from "../SessionProvider";
import ProductTourOverlay from "./ProductTourOverlay";
import { stepsForRole, type TourRole } from "./tour-steps";

/**
 * `pending` — we haven't decided yet whether the tour runs (first client paint).
 * `running` — the tour is on screen.
 * `done`    — finished, skipped, or already seen on a previous visit.
 *
 * The employer dashboard reads this to hold its "2 free ads" gift popup back
 * until the tour is out of the way (PRD §4: tour → gift message → create job).
 */
export type ProductTourStatus = "pending" | "running" | "done";

type ProductTourContextValue = {
  status: ProductTourStatus;
  /** Restart from step 1 — wired to the Help icon (PRD §6). */
  startTour: () => void;
};

const ProductTourContext = createContext<ProductTourContextValue | null>(null);

/**
 * Returns the tour controls, or `null` outside the dashboard shells (e.g. the
 * admin dashboard, which has no tour). Callers must handle the null case.
 */
export function useProductTour(): ProductTourContextValue | null {
  return useContext(ProductTourContext);
}

const STORAGE_PREFIX = "clever-product-tour";
/**
 * Let the dashboard finish its first paint before spotlighting anything — the
 * sidebar renders immediately but pages below it are still resolving data, and
 * a tooltip pinned to a moving target reads as broken.
 */
const AUTO_START_DELAY_MS = 700;

function storageKeyFor(role: TourRole, userId: string): string {
  return `${STORAGE_PREFIX}:${role}:${userId}`;
}

/**
 * Drives the guided product tour for one dashboard role.
 *
 * Auto-starts on the user's first arrival — which is the moment they finish
 * onboarding, since that is the only way into the dashboard — and then never
 * again: completing or skipping writes a per-user flag to localStorage, the
 * same mechanism the employer gift popup already uses. The Help icon can
 * always replay it.
 */
export function ProductTourProvider({
  role,
  children,
}: {
  role: TourRole;
  children: ReactNode;
}) {
  const t = useTranslations("productTour");
  const session = useSession();
  const { open: navOpen, openNav, closeNav } = useMobileNav();

  const [status, setStatus] = useState<ProductTourStatus>("pending");
  const [stepIndex, setStepIndex] = useState(0);

  const steps = useMemo(() => stepsForRole(role), [role]);
  const userId = session?.user.id ?? null;
  const storageKey = userId ? storageKeyFor(role, userId) : null;

  // Kept in refs so the drawer effect below can read the latest values without
  // re-running every time the drawer opens or closes.
  const navOpenRef = useRef(navOpen);
  const openedNavRef = useRef(false);
  useEffect(() => {
    navOpenRef.current = navOpen;
  }, [navOpen]);

  useEffect(() => {
    if (!storageKey) {
      // No session to key the "already seen" flag against — never auto-start,
      // and don't leave the employer gift popup waiting on us forever.
      setStatus("done");
      return;
    }

    let seen = true;
    try {
      seen = Boolean(window.localStorage.getItem(storageKey));
    } catch {
      // localStorage unavailable (private mode / quota) — treat as seen rather
      // than replaying the tour on every single page load.
      seen = true;
    }

    if (seen) {
      setStatus("done");
      return;
    }

    const timer = setTimeout(() => {
      setStepIndex(0);
      setStatus("running");
    }, AUTO_START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [storageKey]);

  // On mobile the nav lives in a drawer, so every step target is off-screen
  // until we open it. Only close it again if the tour was what opened it.
  useEffect(() => {
    if (status !== "running") return;
    if (typeof window === "undefined") return;
    if (window.innerWidth >= 768 || navOpenRef.current) return;
    openedNavRef.current = true;
    openNav();
    // Runs once per tour start; drawer state is read from a ref on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const endTour = useCallback(() => {
    setStatus("done");
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, new Date().toISOString());
      } catch {
        /* localStorage unavailable — the tour just replays next visit */
      }
    }
    if (openedNavRef.current) {
      openedNavRef.current = false;
      closeNav();
    }
  }, [storageKey, closeNav]);

  const startTour = useCallback(() => {
    setStepIndex(0);
    setStatus("running");
  }, []);

  const handleNext = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      endTour();
      return;
    }
    setStepIndex(stepIndex + 1);
  }, [stepIndex, steps.length, endTour]);

  const value = useMemo<ProductTourContextValue>(
    () => ({ status, startTour }),
    [status, startTour],
  );

  const currentStep = status === "running" ? steps[stepIndex] : null;

  return (
    <ProductTourContext.Provider value={value}>
      {children}
      {currentStep ? (
        // Deliberately not keyed per step: keeping one instance mounted lets
        // the spotlight animate from one menu item to the next.
        <ProductTourOverlay
          target={currentStep.target}
          title={t(currentStep.titleKey)}
          body={t(currentStep.bodyKey)}
          stepIndex={stepIndex}
          stepCount={steps.length}
          onNext={handleNext}
          onSkip={endTour}
        />
      ) : null}
    </ProductTourContext.Provider>
  );
}
