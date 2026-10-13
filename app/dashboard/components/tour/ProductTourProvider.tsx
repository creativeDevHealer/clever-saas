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

function readLocalSeen(storageKey: string): boolean {
  try {
    return Boolean(window.localStorage.getItem(storageKey));
  } catch {
    // localStorage unavailable (private mode / quota) — the server flag is
    // the source of truth anyway.
    return false;
  }
}

function writeLocalSeen(storageKey: string): void {
  try {
    if (!window.localStorage.getItem(storageKey)) {
      window.localStorage.setItem(storageKey, new Date().toISOString());
    }
  } catch {
    /* localStorage unavailable — the server flag still covers us */
  }
}

/** Fire-and-forget: record server-side that this user has seen the tour. */
function persistServerSeen(): void {
  void fetch("/api/product-tour", { method: "POST", keepalive: true }).catch(() => {
    /* offline / impersonation (read-only) — localStorage still covers this browser */
  });
}

/**
 * Drives the guided product tour for one dashboard role.
 *
 * Auto-starts on the user's first arrival — which is the moment they finish
 * onboarding, since that is the only way into the dashboard — and then never
 * again. "Seen" is recorded the moment it auto-starts (not only on finish /
 * skip), so leaving mid-tour — reload, closing the tab, navigating — can't
 * make it replay. The flag lives on the user row (`User.productTourSeenAt`,
 * hydrated through the session payload) so it holds across devices and
 * browsers, mirrored in localStorage for an instant answer and as a fallback
 * if the server write fails. The Help icon can always replay it.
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
  const serverSeen = Boolean(session?.user.productTourSeenAt);
  // Read through a ref: the decision is made once per user. If a
  // router.refresh() re-hydrates the session mid-tour with the flag we just
  // wrote, that must not cut the running tour short.
  const serverSeenRef = useRef(serverSeen);
  useEffect(() => {
    serverSeenRef.current = serverSeen;
  }, [serverSeen]);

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

    const seenOnServer = serverSeenRef.current;
    const localSeen = readLocalSeen(storageKey);

    if (seenOnServer || localSeen) {
      // Seen in this browser before the server flag existed (or its write
      // failed) — backfill it so other devices stop showing the tour too.
      if (localSeen && !seenOnServer) persistServerSeen();
      if (seenOnServer) writeLocalSeen(storageKey);
      setStatus("done");
      return;
    }

    const timer = setTimeout(() => {
      // Mark as seen as soon as it is shown: the tour runs once per user.
      writeLocalSeen(storageKey);
      persistServerSeen();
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
    // Already recorded at auto-start; kept as a cheap safety net.
    if (storageKey) writeLocalSeen(storageKey);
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
