"use client";

/**
 * Coupon management (PRD §5.2) and the usage log (PRD §5.3).
 *
 * Coupons are single-use globally, so the list is mostly about seeing what
 * is still redeemable and what has already been spent. A code can be
 * retired before redemption but never edited — see the API for why.
 */

import { Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";

import LoadMoreButton from "../../components/LoadMoreButton";
import {
  Button,
  EmptyState,
  ErrorBanner,
  ExportButton,
  Field,
  FilterInput,
  FilterSelect,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  Td,
  TextArea,
  TextInput,
  Th,
  formatDate,
  formatDateTime,
  formatIls,
} from "../components/ui";
import ReasonDialog from "../components/ReasonDialog";
import { useAdminList } from "../components/useAdminList";

type CouponRow = {
  id: string;
  code: string;
  discountPercent: number;
  productType: string;
  expiresAt: string | null;
  reason: string;
  createdAt: string;
  createdByName: string;
  redeemedAt: string | null;
  redeemedByCompany: string | null;
  redeemedByUserId: string | null;
  status: string;
};

type RedemptionRow = {
  id: string;
  couponCode: string;
  packageCode: string;
  originalPriceIls: number;
  discountPercent: number;
  finalPriceIls: number;
  purchaseType: string;
  createdAt: string;
  employerName: string | null;
  employerUserId: string;
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "AVAILABLE", label: "Available" },
  { value: "REDEEMED", label: "Redeemed" },
  { value: "EXPIRED", label: "Expired" },
  { value: "INACTIVE", label: "Retired" },
];

const PRODUCT_OPTIONS = [
  { value: "", label: "All products" },
  { value: "ONE_TIME", label: "One-time purchase" },
  { value: "SUBSCRIPTION", label: "Subscription" },
  { value: "BOTH", label: "Both" },
];

const PRODUCT_LABELS: Record<string, string> = {
  ONE_TIME: "One-time",
  SUBSCRIPTION: "Subscription",
  BOTH: "Both",
};

function CouponsTab() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [productType, setProductType] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [retiring, setRetiring] = useState<CouponRow | null>(null);

  const filters = useMemo(() => ({ q, status, productType }), [q, status, productType]);
  const { rows, loading, loadingMore, hasMore, loadMore, error, reload } =
    useAdminList<CouponRow>({
      endpoint: "/api/admin/coupons",
      itemsKey: "coupons",
      filters,
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid flex-1 grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <FilterInput label="Search" value={q} onChange={setQ} placeholder="Code or reason…" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          <FilterSelect
            label="Product"
            value={productType}
            onChange={setProductType}
            options={PRODUCT_OPTIONS}
          />
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden />
          New coupon
        </Button>
      </div>

      <ErrorBanner message={error} />

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState message="No coupons match these filters." />
        ) : (
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <Th>Code</Th>
                <Th>Discount</Th>
                <Th>Product</Th>
                <Th>Status</Th>
                <Th>Redeemed by</Th>
                <Th>Expires</Th>
                <Th>Created</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((c) => (
                <tr key={c.id} className="transition hover:bg-slate-50">
                  <Td className="font-mono font-medium text-slate-900">{c.code}</Td>
                  <Td>{c.discountPercent}%</Td>
                  <Td>{PRODUCT_LABELS[c.productType] ?? c.productType}</Td>
                  <Td>
                    <StatusBadge value={c.status} />
                  </Td>
                  <Td>
                    {c.redeemedByUserId ? (
                      <Link
                        href={`/dashboard/admin/employers/${c.redeemedByUserId}`}
                        className="underline-offset-2 hover:underline"
                      >
                        {c.redeemedByCompany ?? "-"}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </Td>
                  <Td>{formatDate(c.expiresAt)}</Td>
                  <Td>
                    {formatDate(c.createdAt)}
                    <span className="ml-1 text-xs text-slate-400">{c.createdByName}</span>
                  </Td>
                  <Td>
                    {c.status === "ACTIVE" ? (
                      <button
                        type="button"
                        onClick={() => setRetiring(c)}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Retire
                      </button>
                    ) : null}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <LoadMoreButton onClick={loadMore} loading={loadingMore} hasMore={hasMore && !loading} />

      <CreateCouponDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={reload}
      />

      <ReasonDialog
        open={retiring !== null}
        title={`Retire coupon ${retiring?.code ?? ""}`}
        description="The code stops working immediately. It can't be reactivated."
        confirmLabel="Retire coupon"
        danger
        onClose={() => setRetiring(null)}
        onConfirm={async (reason) => {
          const res = await fetch(`/api/admin/coupons/${retiring?.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ active: false, reason }),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            return data.error ?? "Could not retire this coupon.";
          }
          setRetiring(null);
          reload();
        }}
      />
    </div>
  );
}

function CreateCouponDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("10");
  const [productType, setProductType] = useState("BOTH");
  const [expiresAt, setExpiresAt] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setCode("");
    setPercent("10");
    setProductType("BOTH");
    setExpiresAt("");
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
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          discountPercent: Number(percent),
          productType,
          // A date input gives a bare yyyy-mm-dd; the API wants an ISO
          // instant, and end-of-day is the intuitive reading of "expires
          // on this date".
          expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
          reason: reason.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not create this coupon.");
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
    code.trim().length >= 3 &&
    Number(percent) >= 1 &&
    Number(percent) <= 100 &&
    reason.trim().length > 0;

  return (
    <Modal
      open={open}
      title="New coupon"
      description="Percentage discount, single-use globally. The first successful payment consumes it."
      onClose={close}
      footer={
        <>
          <Button onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} loading={submitting} disabled={!valid}>
            Create coupon
          </Button>
        </>
      }
    >
      <ErrorBanner message={error} />
      <Field label="Coupon code" required hint="Letters, numbers, dashes. Stored uppercase.">
        <TextInput value={code} onChange={setCode} placeholder="WELCOME20" />
      </Field>
      <Field label="Discount percentage" required>
        <TextInput type="number" min={1} max={100} value={percent} onChange={setPercent} />
      </Field>
      <Field label="Applies to" required>
        <Select
          value={productType}
          onChange={setProductType}
          options={PRODUCT_OPTIONS.filter((o) => o.value)}
        />
      </Field>
      <Field label="Expiry date" hint="Optional. Leave blank for no expiry.">
        <TextInput type="date" value={expiresAt} onChange={setExpiresAt} />
      </Field>
      <Field label="Internal reason / notes" required hint="Written to the audit trail.">
        <TextArea value={reason} onChange={setReason} rows={3} />
      </Field>
    </Modal>
  );
}

const REDEMPTION_TYPE_OPTIONS = [
  { value: "", label: "All purchases" },
  { value: "ONE_TIME", label: "One-time" },
  { value: "SUBSCRIPTION", label: "Subscription" },
];

function RedemptionsTab() {
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filters = useMemo(() => ({ q, type, from, to }), [q, type, from, to]);
  const { rows, loading, loadingMore, hasMore, loadMore, error, queryString } =
    useAdminList<RedemptionRow>({
      endpoint: "/api/admin/coupons/redemptions",
      itemsKey: "redemptions",
      filters,
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid flex-1 grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
          <FilterInput label="Search" value={q} onChange={setQ} placeholder="Code, employer…" />
          <FilterSelect
            label="Purchase type"
            value={type}
            onChange={setType}
            options={REDEMPTION_TYPE_OPTIONS}
          />
          <FilterInput label="From" type="date" value={from} onChange={setFrom} />
          <FilterInput label="To" type="date" value={to} onChange={setTo} />
        </div>
        <ExportButton href={`/api/admin/coupons/redemptions/export?${queryString}`} />
      </div>

      <ErrorBanner message={error} />

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState message="No coupon redemptions yet." />
        ) : (
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <Th>Redeemed</Th>
                <Th>Code</Th>
                <Th>Employer</Th>
                <Th>Product</Th>
                <Th>Type</Th>
                <Th>Original</Th>
                <Th>Discount</Th>
                <Th>Paid</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="transition hover:bg-slate-50">
                  <Td>{formatDateTime(r.createdAt)}</Td>
                  <Td className="font-mono">{r.couponCode}</Td>
                  <Td>
                    <Link
                      href={`/dashboard/admin/employers/${r.employerUserId}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {r.employerName ?? "-"}
                    </Link>
                  </Td>
                  <Td>{r.packageCode}</Td>
                  <Td>{r.purchaseType}</Td>
                  <Td className="text-slate-500 line-through">{formatIls(r.originalPriceIls)}</Td>
                  <Td>{r.discountPercent}%</Td>
                  <Td className="font-medium text-slate-900">{formatIls(r.finalPriceIls)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <LoadMoreButton onClick={loadMore} loading={loadingMore} hasMore={hasMore && !loading} />
    </div>
  );
}

function CouponsPageInner() {
  const [tab, setTab] = useState<"coupons" | "redemptions">("coupons");

  return (
    <div>
      <PageHeader title="Coupons" subtitle="Single-use percentage discount codes" />
      <div className="space-y-4 p-6">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "coupons", label: "Coupons" },
            { value: "redemptions", label: "Usage log" },
          ]}
        />
        {tab === "coupons" ? <CouponsTab /> : <RedemptionsTab />}
      </div>
    </div>
  );
}

export default function AdminCouponsPage() {
  return (
    <Suspense>
      <CouponsPageInner />
    </Suspense>
  );
}
