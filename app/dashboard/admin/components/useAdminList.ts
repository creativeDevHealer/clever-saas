"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * Shared list-fetching behaviour for admin tables.
 *
 * Phase 1 hand-rolled this per page (debounce → fetch page 1 → append on
 * "load more"). Phase 2 adds around ten more list screens, so it lives
 * here once. Behaviour is deliberately identical to the Phase-1 pages:
 * 350ms debounce on any filter change, page-1 replace, load-more append,
 * `cache: "no-store"`.
 *
 * `queryString` is exposed so an Export button can hit
 * `${endpoint}/export?${queryString}` — that is what makes CSV exports
 * respect the filters currently on screen (PRD §13).
 */
export function useAdminList<T>({
  endpoint,
  itemsKey,
  filters,
  pageSize,
}: {
  /** e.g. "/api/admin/audit" */
  endpoint: string;
  /** Key in the JSON response holding the array, e.g. "entries". */
  itemsKey: string;
  /** Filter name → value. Empty-string values are omitted from the query. */
  filters: Record<string, string>;
  pageSize?: number;
}) {
  const [rows, setRows] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Extra top-level fields from the response (e.g. filter dropdown data). */
  const [meta, setMeta] = useState<Record<string, unknown>>({});
  const [reloadToken, setReloadToken] = useState(0);

  // Serialising the filters gives a stable dependency that changes only
  // when a value actually changes, not on every render's new object.
  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(JSON.parse(filterKey) as Record<string, string>)) {
      if (value) params.set(key, value);
    }
    return params.toString();
  }, [filterKey]);

  const buildUrl = useCallback(
    (pageNumber: number) => {
      const params = new URLSearchParams(queryString);
      params.set("page", String(pageNumber));
      if (pageSize) params.set("pageSize", String(pageSize));
      return `${endpoint}?${params}`;
    },
    [endpoint, queryString, pageSize],
  );

  useEffect(() => {
    // `cancelled` lives in the effect scope, not the timeout callback, so
    // the cleanup below can actually flip it — an in-flight response from
    // a superseded filter must not overwrite the current rows.
    let cancelled = false;
    const timer = setTimeout(() => {
      // Flipped here rather than in the effect body so that typing in a
      // search box doesn't strobe the spinner on every keystroke — the
      // previous results stay put until the debounce actually fires.
      setLoading(true);
      setError(null);
      fetch(buildUrl(1), { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
        .then((data) => {
          if (cancelled) return;
          setRows(data[itemsKey] ?? []);
          setPage(1);
          setHasMore(Boolean(data.hasMore));
          // Anything the endpoint returns beyond the list itself — filter
          // dropdown data, badge counts, summary totals. Kept as-is by
          // loadMore, so page-1-only extras survive pagination.
          const rest: Record<string, unknown> = { ...data };
          delete rest[itemsKey];
          delete rest.hasMore;
          delete rest.page;
          delete rest.pageSize;
          setMeta(rest);
        })
        .catch(() => {
          if (cancelled) return;
          setRows([]);
          setError("Could not load this list. Try again.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [buildUrl, itemsKey, reloadToken]);

  const loadMore = useCallback(() => {
    setLoadingMore(true);
    fetch(buildUrl(page + 1), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((data) => {
        setRows((prev) => [...prev, ...((data[itemsKey] ?? []) as T[])]);
        setPage((p) => p + 1);
        setHasMore(Boolean(data.hasMore));
      })
      .catch(() => setError("Could not load more rows."))
      .finally(() => setLoadingMore(false));
  }, [buildUrl, itemsKey, page]);

  /** Re-run the current query — used after a mutation changes a row. */
  const reload = useCallback(() => setReloadToken((t) => t + 1), []);

  return { rows, loading, loadingMore, hasMore, loadMore, error, meta, queryString, reload };
}
