"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { useSession } from "./SessionProvider";

/**
 * Tiny client-side stale-while-revalidate cache for dashboard page data.
 *
 * Why: every dashboard page is a client component that fetched its data
 * after mount with `cache: "no-store"`, so every sidebar navigation showed
 * a spinner while the (far away) API answered. With this cache a revisited
 * page renders the last response immediately and refreshes it in the
 * background.
 *
 *   - Entries live in a module-level Map, so they survive soft navigations
 *     (the JS module stays loaded) and vanish on a full reload.
 *   - Keys are scoped to the signed-in user id, and the whole cache is
 *     cleared when the user changes or on sign-out (`clearCachedJson`), so
 *     one account can never see another account's cached data.
 *   - Concurrent requests for the same key are deduped.
 *   - `invalidateCachedJson(prefix)` marks entries stale (they are still
 *     shown, then refetched). The app-wide `clever-*-updated` window events
 *     invalidate everything.
 */

type Inflight = {
  promise: Promise<unknown>;
  controller: AbortController;
  waiters: number;
  seq: number;
};

type Entry = {
  data?: unknown;
  error?: unknown;
  /** ms epoch of the last successful load; 0 = stale / never loaded. */
  fetchedAt: number;
  inflight?: Inflight;
  /** Increments per started request; only the latest may write. */
  seq: number;
  /** Increments on every invalidation; mounted hooks refetch on change. */
  gen: number;
};

export type CachedJsonFetcher<T> = (url: string, signal: AbortSignal) => Promise<T>;

/** Thrown by the default fetcher for non-2xx responses. */
export class CachedJsonHttpError extends Error {
  status: number;
  payload: unknown;
  constructor(status: number, payload: unknown) {
    super(
      payload && typeof payload === "object" && typeof (payload as { error?: unknown }).error === "string"
        ? (payload as { error: string }).error
        : `Request failed with status ${status}`,
    );
    this.status = status;
    this.payload = payload;
  }
}

const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
let cacheOwner: string | null = null;

const GLOBAL_INVALIDATION_EVENTS = [
  "clever-billing-updated",
  "clever-profile-updated",
  "clever-messaging-read",
] as const;
let windowListenersInstalled = false;

function installWindowListeners() {
  if (windowListenersInstalled || typeof window === "undefined") return;
  windowListenersInstalled = true;
  const invalidateAll = () => invalidateCachedJson("");
  for (const name of GLOBAL_INVALIDATION_EVENTS) {
    window.addEventListener(name, invalidateAll);
  }
}

function scopedKey(owner: string, url: string) {
  return `${owner}::${url}`;
}

function notify(key: string) {
  listeners.get(key)?.forEach((listener) => listener());
}

function setEntry(key: string, patch: Partial<Entry>) {
  const prev = cache.get(key) ?? { fetchedAt: 0, seq: 0, gen: 0 };
  cache.set(key, { ...prev, ...patch });
  notify(key);
}

function ensureOwner(owner: string) {
  if (cacheOwner === owner) return;
  // A different account is now signed in: nothing cached for the previous
  // one may be reused.
  if (cacheOwner !== null) {
    cache.forEach((entry) => entry.inflight?.controller.abort());
    cache.clear();
  }
  cacheOwner = owner;
}

/** Mark every entry whose URL starts with `prefix` stale and refetch the
 *  ones currently on screen. `""` invalidates everything. `exceptUrl`
 *  leaves one entry alone (the caller is refreshing it itself). */
export function invalidateCachedJson(prefix: string, options: { exceptUrl?: string } = {}) {
  cache.forEach((entry, key) => {
    const url = key.slice(key.indexOf("::") + 2);
    if (url.startsWith(prefix) && url !== options.exceptUrl) {
      // Bump seq so an in-flight request that started before the change
      // can't overwrite the entry with pre-change data as "fresh".
      cache.set(key, {
        ...entry,
        fetchedAt: 0,
        inflight: undefined,
        seq: entry.seq + 1,
        gen: entry.gen + 1,
      });
      notify(key);
    }
  });
}

/** Forget an entry's data. Entries a mounted hook is watching are reset
 *  (with a new generation, so that hook refetches) instead of deleted. */
function forgetEntry(key: string, entry: Entry) {
  entry.inflight?.controller.abort();
  if (listeners.has(key)) {
    cache.set(key, {
      fetchedAt: 0,
      seq: entry.seq + 1,
      gen: entry.gen + 1,
    });
  } else {
    cache.delete(key);
  }
  notify(key);
}

/** Forget every entry whose URL starts with `prefix` entirely (unlike
 *  `invalidateCachedJson`, nothing stale is shown afterwards). */
export function dropCachedJson(prefix: string) {
  cache.forEach((entry, key) => {
    const url = key.slice(key.indexOf("::") + 2);
    if (url.startsWith(prefix)) forgetEntry(key, entry);
  });
}

/** Drop everything (sign-out). */
export function clearCachedJson() {
  cache.forEach((entry, key) => forgetEntry(key, entry));
  cacheOwner = null;
}

async function defaultFetcher(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { cache: "no-store", signal });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new CachedJsonHttpError(response.status, payload);
  return payload;
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Start (or join) a request for `key`. `force` always starts a new request
 * (used after mutations, where an older in-flight request may predate the
 * change).
 */
function startFetch(
  key: string,
  url: string,
  fetcher: CachedJsonFetcher<unknown>,
  force: boolean,
): Inflight {
  const existing = cache.get(key);
  if (!force && existing?.inflight) {
    existing.inflight.waiters += 1;
    return existing.inflight;
  }
  const seq = (existing?.seq ?? 0) + 1;
  const controller = new AbortController();
  const inflight: Inflight = {
    controller,
    waiters: 1,
    seq,
    promise: fetcher(url, controller.signal).then(
      (data) => {
        const current = cache.get(key);
        if (current && current.seq === seq) {
          cache.set(key, {
            ...current,
            data,
            error: undefined,
            fetchedAt: Date.now(),
            inflight: undefined,
          });
          notify(key);
        }
        return data;
      },
      (error: unknown) => {
        const current = cache.get(key);
        if (current && current.seq === seq) {
          cache.set(key, {
            ...current,
            error: isAbortError(error) ? current.error : error,
            inflight: undefined,
          });
          notify(key);
        }
        throw error;
      },
    ),
  };
  // Never surface an unhandled rejection from a background revalidation.
  inflight.promise.catch(() => {});
  setEntry(key, { inflight, seq });
  return inflight;
}

function releaseInflight(key: string, inflight: Inflight, abortWhenUnused: boolean) {
  inflight.waiters -= 1;
  if (abortWhenUnused && inflight.waiters <= 0) {
    const current = cache.get(key);
    if (current?.inflight === inflight) {
      inflight.controller.abort();
      cache.set(key, { ...current, inflight: undefined });
      notify(key);
    }
  }
}

export type UseCachedJsonOptions<T> = {
  /** Cached data younger than this is used without a background refetch.
   *  Default 0: always show cached data, then revalidate. */
  ttlMs?: number;
  /** Custom loader. Throw for responses that must not be cached. */
  fetcher?: CachedJsonFetcher<T>;
  /** Abort this hook's request when the key changes or the component
   *  unmounts and nobody else is waiting for it (search-as-you-type). */
  abortOnChange?: boolean;
};

export type UseCachedJsonResult<T> = {
  data: T | undefined;
  error: unknown;
  /** True only while there is nothing to show yet for this key. */
  loading: boolean;
  /** True while any request (including a background one) is running. */
  validating: boolean;
  /** Force a fresh request; resolves with the new data (or undefined on
   *  failure). */
  refresh: () => Promise<T | undefined>;
  /** Locally replace the cached data (e.g. an optimistic update). */
  mutate: (updater: T | ((prev: T | undefined) => T)) => void;
};

const EMPTY_SUBSCRIBE = () => () => {};

/**
 * Read `url` through the client cache. Pass `null` to skip loading.
 */
export function useCachedJson<T>(
  url: string | null,
  options: UseCachedJsonOptions<T> = {},
): UseCachedJsonResult<T> {
  const session = useSession();
  const owner = session?.user.id ?? "anonymous";
  const key = url === null ? null : scopedKey(owner, url);
  const { ttlMs = 0, abortOnChange = false } = options;

  // Keep the latest fetcher without making it an effect dependency (callers
  // usually pass an inline function).
  const fetcherRef = useRef<CachedJsonFetcher<unknown>>(
    (options.fetcher as CachedJsonFetcher<unknown> | undefined) ?? defaultFetcher,
  );
  useEffect(() => {
    fetcherRef.current =
      (options.fetcher as CachedJsonFetcher<unknown> | undefined) ?? defaultFetcher;
  });

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (key === null) return () => {};
      let set = listeners.get(key);
      if (!set) {
        set = new Set();
        listeners.set(key, set);
      }
      set.add(onChange);
      return () => {
        set.delete(onChange);
        if (set.size === 0) listeners.delete(key);
      };
    },
    [key],
  );
  const entry = useSyncExternalStore(
    key === null ? EMPTY_SUBSCRIBE : subscribe,
    () => (key === null ? undefined : cache.get(key)),
    () => undefined,
  );

  // Fetch on mount / key change (when missing or older than ttl), and again
  // whenever the entry is invalidated while mounted (`gen` changes).
  const generation = entry?.gen ?? 0;
  useEffect(() => {
    if (key === null || url === null) return;
    installWindowListeners();
    ensureOwner(owner);
    const current = cache.get(key);
    let inflight = current?.inflight;
    if (inflight) {
      inflight.waiters += 1;
    } else {
      const isStale =
        !current || current.fetchedAt === 0 || Date.now() - current.fetchedAt >= ttlMs;
      if (!isStale) return;
      inflight = startFetch(key, url, fetcherRef.current, false);
    }
    const mine = inflight;
    return () => releaseInflight(key, mine, abortOnChange);
  }, [key, url, owner, ttlMs, abortOnChange, generation]);

  const refresh = useCallback(async () => {
    if (key === null || url === null) return undefined;
    installWindowListeners();
    ensureOwner(owner);
    const inflight = startFetch(key, url, fetcherRef.current, true);
    try {
      return (await inflight.promise) as T;
    } catch {
      return undefined;
    } finally {
      inflight.waiters -= 1;
    }
  }, [key, url, owner]);

  const mutate = useCallback(
    (updater: T | ((prev: T | undefined) => T)) => {
      if (key === null) return;
      ensureOwner(owner);
      const prev = cache.get(key)?.data as T | undefined;
      const next =
        typeof updater === "function" ? (updater as (p: T | undefined) => T)(prev) : updater;
      setEntry(key, { data: next });
    },
    [key, owner],
  );

  const data = entry?.data as T | undefined;
  return {
    data,
    error: entry?.error,
    loading: key !== null && data === undefined && (entry?.error === undefined || Boolean(entry?.inflight)),
    validating: Boolean(entry?.inflight),
    refresh,
    mutate,
  };
}

/**
 * Non-hook access for pages that keep their own form state: read whatever
 * is cached for `url` (for the signed-in `userId`) without subscribing.
 */
export function peekCachedJson<T>(userId: string | null | undefined, url: string): T | undefined {
  const owner = userId ?? "anonymous";
  return cache.get(scopedKey(owner, url))?.data as T | undefined;
}

/** True when `url` has cached data that hasn't been invalidated since it
 *  was loaded (i.e. no background refetch is needed to trust it). */
export function isCachedJsonFresh(userId: string | null | undefined, url: string): boolean {
  const owner = userId ?? "anonymous";
  const entry = cache.get(scopedKey(owner, url));
  return Boolean(entry && entry.data !== undefined && entry.fetchedAt > 0);
}

/** Store data for `url` (for the signed-in `userId`) after loading it
 *  outside the hook. */
export function primeCachedJson(userId: string | null | undefined, url: string, data: unknown) {
  const owner = userId ?? "anonymous";
  // Pages that only use peek/prime still need the app-wide invalidation
  // events to mark their entries stale.
  installWindowListeners();
  ensureOwner(owner);
  const key = scopedKey(owner, url);
  const prev = cache.get(key);
  setEntry(key, {
    data,
    error: undefined,
    fetchedAt: Date.now(),
    // Supersede anything in flight so it can't overwrite this newer data.
    inflight: undefined,
    seq: (prev?.seq ?? 0) + 1,
  });
}
