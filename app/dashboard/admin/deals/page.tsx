"use client";

/**
 * Custom deals (PRD §6) — negotiated offers for a single employer that
 * never appear on the public pricing page.
 *
 * Terms are immutable once created; the only change is a status move
 * (offered → active → cancelled), so "editing" a deal means cancelling it
 * and creating its replacement. That keeps an honest trail of both.
 */

import { Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";

import LoadMoreButton from "../../components/LoadMoreButton";
import ReasonDialog from "../components/ReasonDialog";
import {
  Button,
  EmptyState,
  ErrorBanner,
  Field,
  FilterInput,
  FilterSelect,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Td,
  TextArea,
  TextInput,
  Th,
  formatDate,
  formatIls,
} from "../components/ui";
import { useAdminList } from "../components/useAdminList";

type DealRow = {
  id: string;
  type: string;
  status: string;
  postings: number;
  durationWeeks: number;
  pricePerPostingIls: number | null;
  priceIls: number;
  autoRenew: boolean;
  minCommitmentMonths: number | null;
  cancellationRules: string | null;
  expiresAt: string | null;
  reason: string;
  createdAt: string;
  employerName: string | null;
  employerUserId: string;
  createdByName: string;
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "OFFERED", label: "Offered" },
  { value: "ACTIVE", label: "Active" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "EXPIRED", label: "Expired" },
];

const TYPE_OPTIONS = [
  { value: "", label: "All types" },
  { value: "ONE_TIME_PACKAGE", label: "One-time package" },
  { value: "SUBSCRIPTION", label: "Monthly subscription" },
];

const DURATION_OPTIONS = [
  { value: "2", label: "2 weeks" },
  { value: "4", label: "1 month" },
];

function DealsPageInner() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [statusChange, setStatusChange] = useState<{ deal: DealRow; next: string } | null>(null);

  const filters = useMemo(() => ({ q, status, type }), [q, status, type]);
  const { rows, loading, loadingMore, hasMore, loadMore, error, reload } = useAdminList<DealRow>({
    endpoint: "/api/admin/deals",
    itemsKey: "deals",
    filters,
  });

  return (
    <div>
      <PageHeader
        title="Custom deals"
        subtitle="Negotiated offers outside the public pricing page"
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden />
            New deal
          </Button>
        }
      />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <FilterInput label="Search" value={q} onChange={setQ} placeholder="Company or reason…" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          <FilterSelect label="Type" value={type} onChange={setType} options={TYPE_OPTIONS} />
        </div>

        <ErrorBanner message={error} />

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState message="No custom deals match these filters." />
          ) : (
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <Th>Employer</Th>
                  <Th>Type</Th>
                  <Th>Terms</Th>
                  <Th>Price</Th>
                  <Th>Status</Th>
                  <Th>Expires</Th>
                  <Th>Created</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((d) => (
                  <tr key={d.id} className="transition hover:bg-slate-50">
                    <Td className="font-medium text-slate-900">
                      <Link
                        href={`/dashboard/admin/employers/${d.employerUserId}`}
                        className="underline-offset-2 hover:underline"
                      >
                        {d.employerName ?? "—"}
                      </Link>
                    </Td>
                    <Td>
                      {d.type === "SUBSCRIPTION" ? "Monthly subscription" : "One-time package"}
                    </Td>
                    <Td>
                      {d.postings} postings
                      {d.type === "SUBSCRIPTION" ? "/month" : ""} ·{" "}
                      {d.durationWeeks === 2 ? "2 weeks" : "1 month"} each
                      {d.minCommitmentMonths
                        ? ` · min ${d.minCommitmentMonths} months`
                        : ""}
                    </Td>
                    <Td className="font-medium text-slate-900">
                      {formatIls(d.priceIls)}
                      {d.type === "SUBSCRIPTION" ? "/mo" : ""}
                    </Td>
                    <Td>
                      <StatusBadge value={d.status} />
                    </Td>
                    <Td>{formatDate(d.expiresAt)}</Td>
                    <Td>
                      {formatDate(d.createdAt)}
                      <span className="ml-1 text-xs text-slate-400">{d.createdByName}</span>
                    </Td>
                    <Td>
                      <div className="flex gap-2">
                        {d.status === "OFFERED" ? (
                          <button
                            type="button"
                            onClick={() => setStatusChange({ deal: d, next: "ACTIVE" })}
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            Activate
                          </button>
                        ) : null}
                        {d.status === "OFFERED" || d.status === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => setStatusChange({ deal: d, next: "CANCELLED" })}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            Cancel
                          </button>
                        ) : null}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <LoadMoreButton onClick={loadMore} loading={loadingMore} hasMore={hasMore && !loading} />
      </div>

      <CreateDealDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreated={reload} />

      <ReasonDialog
        open={statusChange !== null}
        title={
          statusChange?.next === "CANCELLED" ? "Cancel custom deal" : "Activate custom deal"
        }
        description={
          statusChange?.next === "CANCELLED"
            ? "The deal stops applying. Create a replacement if the terms are being renegotiated."
            : "Marks the deal as live for this employer."
        }
        confirmLabel={statusChange?.next === "CANCELLED" ? "Cancel deal" : "Activate deal"}
        danger={statusChange?.next === "CANCELLED"}
        onClose={() => setStatusChange(null)}
        onConfirm={async (reason) => {
          const res = await fetch(`/api/admin/deals/${statusChange?.deal.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: statusChange?.next, reason }),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            return data.error ?? "Could not update this deal.";
          }
          setStatusChange(null);
          reload();
        }}
      />
    </div>
  );
}

type EmployerOption = { id: string; companyName: string | null; email: string };

function CreateDealDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [employers, setEmployers] = useState<EmployerOption[]>([]);
  const [employerUserId, setEmployerUserId] = useState("");
  const [type, setType] = useState("ONE_TIME_PACKAGE");
  const [postings, setPostings] = useState("10");
  const [durationWeeks, setDurationWeeks] = useState("4");
  const [pricePerPosting, setPricePerPosting] = useState("");
  const [price, setPrice] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [minCommitment, setMinCommitment] = useState("");
  const [cancellationRules, setCancellationRules] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Employer picker options. Loaded once when the dialog first opens
  // rather than on mount, so the page doesn't pay for a list nobody asked
  // to see. 200 covers the current marketplace comfortably.
  useEffect(() => {
    if (!open || employers.length > 0) return;
    fetch("/api/admin/employers?pageSize=100", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((data) =>
        setEmployers(
          data.employers.map((e: { id: string; companyName: string | null; email: string }) => ({
            id: e.id,
            companyName: e.companyName,
            email: e.email,
          })),
        ),
      )
      .catch(() => setError("Could not load the employer list."));
  }, [open, employers.length]);

  const isSubscription = type === "SUBSCRIPTION";

  const reset = () => {
    setEmployerUserId("");
    setType("ONE_TIME_PACKAGE");
    setPostings("10");
    setDurationWeeks("4");
    setPricePerPosting("");
    setPrice("");
    setExpiresAt("");
    setMinCommitment("");
    setCancellationRules("");
    setReason("");
    setError(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employerUserId,
          type,
          postings: Number(postings),
          durationWeeks: Number(durationWeeks),
          pricePerPostingIls: pricePerPosting ? Number(pricePerPosting) : null,
          priceIls: Number(price),
          expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
          minCommitmentMonths: isSubscription && minCommitment ? Number(minCommitment) : null,
          cancellationRules: isSubscription ? cancellationRules.trim() || null : null,
          autoRenew: isSubscription,
          reason: reason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not create this deal.");
        return;
      }
      // The deal is saved even if Stripe rejected the price — say so
      // rather than reporting a clean success.
      if (data.stripeError) {
        setError(
          `Deal saved, but Stripe could not create its price: ${data.stripeError}. The deal cannot be billed until this is fixed.`,
        );
        onCreated();
        return;
      }
      reset();
      onCreated();
      onClose();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSubmitting(false);
    }
  };

  const valid =
    employerUserId.length > 0 &&
    Number(postings) >= 1 &&
    Number(price) >= 1 &&
    reason.trim().length > 0;

  return (
    <Modal
      open={open}
      title="New custom deal"
      description="Not shown on the public pricing page. A Stripe price is created for it immediately."
      onClose={close}
      footer={
        <>
          <Button onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} loading={submitting} disabled={!valid}>
            Create deal
          </Button>
        </>
      }
    >
      <ErrorBanner message={error} />
      <Field label="Employer" required>
        <Select
          value={employerUserId}
          onChange={setEmployerUserId}
          options={[
            { value: "", label: "Select an employer…" },
            ...employers.map((e) => ({
              value: e.id,
              label: e.companyName ? `${e.companyName} (${e.email})` : e.email,
            })),
          ]}
        />
      </Field>
      <Field label="Deal type" required>
        <Select value={type} onChange={setType} options={TYPE_OPTIONS.filter((o) => o.value)} />
      </Field>
      <Field
        label={isSubscription ? "Postings per month" : "Number of job postings"}
        required
      >
        <TextInput type="number" min={1} value={postings} onChange={setPostings} />
      </Field>
      <Field label="Duration per posting" required>
        <Select value={durationWeeks} onChange={setDurationWeeks} options={DURATION_OPTIONS} />
      </Field>
      <Field label="Price per posting (₪)" hint="Optional, for your reference only.">
        <TextInput type="number" min={0} value={pricePerPosting} onChange={setPricePerPosting} />
      </Field>
      <Field
        label={isSubscription ? "Fixed monthly price (₪)" : "Total package price (₪)"}
        required
      >
        <TextInput type="number" min={1} value={price} onChange={setPrice} />
      </Field>
      {isSubscription ? (
        <>
          <Field label="Minimum commitment (months)" hint="Optional.">
            <TextInput type="number" min={0} value={minCommitment} onChange={setMinCommitment} />
          </Field>
          <Field label="Cancellation rules" hint="Optional. Free text, stored with the deal.">
            <TextArea value={cancellationRules} onChange={setCancellationRules} rows={2} />
          </Field>
        </>
      ) : (
        <Field label="Offer expiry date" hint="Optional.">
          <TextInput type="date" value={expiresAt} onChange={setExpiresAt} />
        </Field>
      )}
      <Field label="Internal reason / notes" required hint="Written to the audit trail.">
        <TextArea value={reason} onChange={setReason} rows={3} />
      </Field>
    </Modal>
  );
}

export default function AdminDealsPage() {
  return (
    <Suspense>
      <DealsPageInner />
    </Suspense>
  );
}
