"use client";

import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import LoadMoreButton from "../../components/LoadMoreButton";
import {
  EmptyState,
  FilterInput,
  FilterSelect,
  PageHeader,
  StatusBadge,
  Td,
  Th,
  formatDate,
} from "../components/ui";

type EmployerRow = {
  id: string;
  companyName: string | null;
  contactName: string | null;
  email: string;
  phone: string | null;
  createdAt: string;
  jobsCount: number;
  activeJobsCount: number;
  status: string;
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "ONBOARDING", label: "Draft / onboarding" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUSPENDED", label: "Suspended" },
];

const ACTIVE_JOBS_OPTIONS = [
  { value: "", label: "All" },
  { value: "yes", label: "Has active jobs" },
  { value: "no", label: "No active jobs" },
];

function EmployersPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [hasActiveJobs, setHasActiveJobs] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");

  const [rows, setRows] = useState<EmployerRow[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  const filterKey = useMemo(
    () => JSON.stringify([q, status, hasActiveJobs, createdFrom, createdTo]),
    [q, status, hasActiveJobs, createdFrom, createdTo],
  );

  useEffect(() => {
    setLoading(true);
    // Small debounce so typing in the search box doesn't fire per keystroke.
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: "1" });
      if (q) params.set("q", q);
      if (status) params.set("status", status);
      if (hasActiveJobs) params.set("hasActiveJobs", hasActiveJobs);
      if (createdFrom) params.set("createdFrom", createdFrom);
      if (createdTo) params.set("createdTo", createdTo);
      fetch(`/api/admin/employers?${params}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
        .then((data) => {
          setRows(data.employers);
          setPage(1);
          setHasMore(data.hasMore);
        })
        .catch(() => setRows([]))
        .finally(() => setLoading(false));
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  const [loadingMore, setLoadingMore] = useState(false);
  const loadMore = () => {
    setLoadingMore(true);
    const params = new URLSearchParams({ page: String(page + 1) });
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (hasActiveJobs) params.set("hasActiveJobs", hasActiveJobs);
    if (createdFrom) params.set("createdFrom", createdFrom);
    if (createdTo) params.set("createdTo", createdTo);
    fetch(`/api/admin/employers?${params}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((data) => {
        setRows((prev) => [...prev, ...data.employers]);
        setPage((p) => p + 1);
        setHasMore(data.hasMore);
      })
      .finally(() => setLoadingMore(false));
  };

  return (
    <div>
      <PageHeader title="Employers" subtitle="All employer accounts" />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3 xl:grid-cols-5">
          <FilterInput
            label="Search"
            value={q}
            onChange={setQ}
            placeholder="Company, contact, email, phone…"
          />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          <FilterSelect
            label="Active jobs"
            value={hasActiveJobs}
            onChange={setHasActiveJobs}
            options={ACTIVE_JOBS_OPTIONS}
          />
          <FilterInput label="Created from" type="date" value={createdFrom} onChange={setCreatedFrom} />
          <FilterInput label="Created to" type="date" value={createdTo} onChange={setCreatedTo} />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState message="No employers match these filters." />
          ) : (
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <Th>Company</Th>
                  <Th>Contact</Th>
                  <Th>Email</Th>
                  <Th>Phone</Th>
                  <Th>Created</Th>
                  <Th>Jobs</Th>
                  <Th>Active</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/admin/employers/${r.id}`)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <Td className="font-medium text-slate-900">{r.companyName ?? "—"}</Td>
                    <Td>{r.contactName ?? "—"}</Td>
                    <Td>{r.email}</Td>
                    <Td>{r.phone ?? "—"}</Td>
                    <Td>{formatDate(r.createdAt)}</Td>
                    <Td>{r.jobsCount}</Td>
                    <Td>{r.activeJobsCount}</Td>
                    <Td>
                      <StatusBadge value={r.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <LoadMoreButton onClick={loadMore} loading={loadingMore} hasMore={hasMore && !loading} />
      </div>
    </div>
  );
}

export default function AdminEmployersPage() {
  return (
    <Suspense>
      <EmployersPageInner />
    </Suspense>
  );
}
