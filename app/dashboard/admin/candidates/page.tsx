"use client";

import { ChevronDown, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, useEffect, useMemo, useState } from "react";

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
  formatDateTime,
} from "../components/ui";

type CandidateRow = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  createdAt: string;
  profileComplete: boolean;
  profileScore: number;
  assessmentStatus: string;
  assessmentCompletedAt: string | null;
  assessmentRetakeAvailableAt: string | null;
  videoUploaded: boolean;
  databaseOptIn: boolean;
  status: string;
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "ONBOARDING", label: "Incomplete profile" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUSPENDED", label: "Suspended" },
];

const YES_NO = (allLabel: string) => [
  { value: "", label: allLabel },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

function CandidatesPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [profileComplete, setProfileComplete] = useState(
    searchParams.get("profileComplete") ?? "",
  );
  const [assessment, setAssessment] = useState(searchParams.get("assessment") ?? "");
  const [video, setVideo] = useState("");
  const [optIn, setOptIn] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [sort, setSort] = useState<"asc" | "desc">("desc");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [rows, setRows] = useState<CandidateRow[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const buildParams = (pageNum: number) => {
    const params = new URLSearchParams({ page: String(pageNum) });
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (profileComplete) params.set("profileComplete", profileComplete);
    if (assessment) params.set("assessment", assessment);
    if (video) params.set("video", video);
    if (optIn) params.set("optIn", optIn);
    if (createdFrom) params.set("createdFrom", createdFrom);
    if (createdTo) params.set("createdTo", createdTo);
    if (sort !== "desc") params.set("sort", sort);
    return params;
  };

  const filterKey = useMemo(
    () =>
      JSON.stringify([q, status, profileComplete, assessment, video, optIn, createdFrom, createdTo, sort]),
    [q, status, profileComplete, assessment, video, optIn, createdFrom, createdTo, sort],
  );

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/admin/candidates?${buildParams(1)}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
        .then((data) => {
          setRows(data.candidates);
          setPage(1);
          setHasMore(data.hasMore);
        })
        .catch(() => setRows([]))
        .finally(() => setLoading(false));
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  const loadMore = () => {
    setLoadingMore(true);
    fetch(`/api/admin/candidates?${buildParams(page + 1)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((data) => {
        setRows((prev) => [...prev, ...data.candidates]);
        setPage((p) => p + 1);
        setHasMore(data.hasMore);
      })
      .finally(() => setLoadingMore(false));
  };

  return (
    <div>
      <PageHeader title="Candidates" subtitle="All candidate / sales agent accounts" />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4 xl:grid-cols-8">
          <FilterInput label="Search" value={q} onChange={setQ} placeholder="Name, email, phone…" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          <FilterSelect
            label="Profile complete"
            value={profileComplete}
            onChange={setProfileComplete}
            options={YES_NO("All")}
          />
          <FilterSelect
            label="Assessment done"
            value={assessment}
            onChange={setAssessment}
            options={YES_NO("All")}
          />
          <FilterSelect label="Video" value={video} onChange={setVideo} options={YES_NO("All")} />
          <FilterSelect label="DB opt-in" value={optIn} onChange={setOptIn} options={YES_NO("All")} />
          <FilterInput label="Created from" type="date" value={createdFrom} onChange={setCreatedFrom} />
          <FilterInput label="Created to" type="date" value={createdTo} onChange={setCreatedTo} />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState message="No candidates match these filters." />
          ) : (
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Phone</Th>
                  <Th
                    onClick={() => setSort((d) => (d === "desc" ? "asc" : "desc"))}
                    sortDirection={sort}
                  >
                    Registered
                  </Th>
                  <Th>Profile</Th>
                  <Th>Assessment</Th>
                  <Th>Video</Th>
                  <Th>DB opt-in</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const expanded = expandedId === r.id;
                  return (
                    <Fragment key={r.id}>
                      <tr
                        onClick={() => router.push(`/dashboard/admin/candidates/${r.id}`)}
                        className={`cursor-pointer transition hover:bg-slate-50 ${
                          expanded ? "bg-slate-50" : ""
                        }`}
                      >
                        <Td className="font-medium text-slate-900">
                          {[r.firstName, r.lastName].filter(Boolean).join(" ") || r.fullName}
                        </Td>
                        <Td>{r.email}</Td>
                        <Td>{r.phone ?? "—"}</Td>
                        <Td>{formatDate(r.createdAt)}</Td>
                        <Td>
                          <span className={r.profileComplete ? "text-emerald-700" : "text-amber-700"}>
                            {r.profileScore}%
                          </span>
                        </Td>
                        <Td>
                          <div className="flex items-center gap-2">
                            <StatusBadge value={r.assessmentStatus} />
                            <button
                              type="button"
                              aria-label={expanded ? "Hide assessment details" : "Show assessment details"}
                              aria-expanded={expanded}
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedId((id) => (id === r.id ? null : r.id));
                              }}
                              className="rounded p-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                                aria-hidden
                              />
                            </button>
                          </div>
                        </Td>
                        <Td>{r.videoUploaded ? "Yes" : "No"}</Td>
                        <Td>{r.databaseOptIn ? "Opt-in" : "Opt-out"}</Td>
                        <Td>
                          <StatusBadge value={r.status} />
                        </Td>
                      </tr>
                      {expanded ? (
                        <tr className="bg-slate-50">
                          <td colSpan={9} className="px-4 pb-4 pt-1">
                            <div className="rounded-lg border border-slate-200 bg-white p-4">
                              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                Assessment &amp; database
                              </p>
                              <dl className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
                                <div className="flex items-center justify-between gap-4 border-b border-slate-50 py-1.5">
                                  <dt className="text-sm text-slate-500">Assessment</dt>
                                  <dd className="text-right">
                                    <StatusBadge value={r.assessmentStatus} />
                                  </dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 border-b border-slate-50 py-1.5">
                                  <dt className="text-sm text-slate-500">Completed at</dt>
                                  <dd className="text-right text-sm font-medium text-slate-800">
                                    {formatDateTime(r.assessmentCompletedAt)}
                                  </dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 border-b border-slate-50 py-1.5">
                                  <dt className="text-sm text-slate-500">Retake available</dt>
                                  <dd className="text-right text-sm font-medium text-slate-800">
                                    {formatDateTime(r.assessmentRetakeAvailableAt)}
                                  </dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 border-b border-slate-50 py-1.5">
                                  <dt className="text-sm text-slate-500">Candidate database</dt>
                                  <dd className="text-right text-sm font-medium text-slate-800">
                                    {r.databaseOptIn ? "Included" : "Excluded"}
                                  </dd>
                                </div>
                              </dl>
                              <button
                                type="button"
                                onClick={() => router.push(`/dashboard/admin/candidates/${r.id}`)}
                                className="mt-3 text-xs font-medium text-sky-600 underline hover:text-sky-800"
                              >
                                Open full profile →
                              </button>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <LoadMoreButton onClick={loadMore} loading={loadingMore} hasMore={hasMore && !loading} />
      </div>
    </div>
  );
}

export default function AdminCandidatesPage() {
  return (
    <Suspense>
      <CandidatesPageInner />
    </Suspense>
  );
}
