"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { FullSessionPayload } from "@/lib/session-data";

type Ctx = FullSessionPayload | null;

const SessionContext = createContext<Ctx>(null);

/**
 * Hydrated once from the server layout with the full session payload (user +
 * candidate + employer profiles). Replaces per-component `/api/auth/me`
 * fetches — a single page load used to fire up to 3 redundant calls from
 * sidebar, page, and widget.
 */
export function SessionProvider({
  session,
  children,
}: {
  session: FullSessionPayload | null;
  children: ReactNode;
}) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

/**
 * Returns the server-hydrated session payload, or `null` outside a provider
 * (e.g. on pre-login pages). Callers that previously fetched /api/auth/me
 * should call this instead.
 */
export function useSession(): FullSessionPayload | null {
  return useContext(SessionContext);
}
