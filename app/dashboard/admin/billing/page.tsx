"use client";

/**
 * Billing / subscriptions admin (PRD §7).
 *
 * Four views behind tabs: transactions (§7.1), job-posting balances
 * (§7.2), subscriptions (§7.3 + §7.4), and the permanent discounts
 * registry (§7.5). They share a page because they answer variations of
 * the same question and an admin moves between them constantly.
 */

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";

import LoadMoreButton from "../../components/LoadMoreButton";
import {
  EmptyState,
  ErrorBanner,
  ExportButton,
  FilterInput,
  FilterSelect,
  PageHeader,
  StatusBadge,
  Tabs,
  Td,
  Th,
  formatDate,
  formatDateTime,
  formatIls,
} from "../components/ui";
import { useAdminList } from "../components/useAdminList";

/* ------------------------------ Transactions ----------------------------- */

type TransactionRow = {
  id: string;
  employerName: string | null;
  employerUserId: string;
  orderType: string;
  packageCode: string;
  status: string;
  statusLabel: string;
  originalPriceIls: number;
  discountPercent: number | null;
  couponCode: string | null;
  finalPriceIls: number;
  createdAt: string;
  completedAt: string | null;
  invoiceNumber: string | null;
  invoiceUrl: string | null;
};

const PAYMENT_STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "COMPLETED", label: "Paid" },
  { value: "PENDING", label: "Pending" },
  { value: "FAILED", label: "Failed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const ORDER_TYPE_OPTIONS = [
  { value: "", label: "All products" },
  { value: "CREDITS", label: "Job posting purchase" },
  { value: "AD_SUBSCRIPTION", label: "Ad subscription" },
  { value: "SUBSCRIPTION", label: "Candidate database" },
];

const BILLING_OPTIONS = [
  { value: "", label: "One-time & subscription" },
  { value: "ONE_TIME", label: "One-time only" },
  { value: "SUBSCRIPTION", label: "Subscription only" },
];

const COUPON_OPTIONS = [
  { value: "", label: "With & without coupon" },
  { value: "WITH", label: "Coupon used" },
  { value: "WITHOUT", label: "No coupon" },
];

function TransactionsTab() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [orderType, setOrderType] = useState("");
  const [billing, setBilling] = useState("");
  const [coupon, setCoupon] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filters = useMemo(
    () => ({ q, status, orderType, billing, coupon, from, to }),
    [q, status, orderType, billing, coupon, from, to],
  );

  const { rows, loading, loadingMore, hasMore, loadMore, error, meta, queryString } =
    useAdminList<TransactionRow>({
      endpoint: "/api/admin/billing/transactions",
      itemsKey: "transactions",
      filters,
    });

  const totals = meta.totals as { paidCount: number; paidAmountIls: number } | undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid flex-1 grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4 xl:grid-cols-7">
          <FilterInput label="Search" value={q} onChange={setQ} placeholder="Employer, code…" />
          <FilterSelect
            label="Payment status"
            value={status}
            onChange={setStatus}
            options={PAYMENT_STATUS_OPTIONS}
          />
          <FilterSelect
            label="Product type"
            value={orderType}
            onChange={setOrderType}
            options={ORDER_TYPE_OPTIONS}
          />
          <FilterSelect
            label="Billing"
            value={billing}
            onChange={setBilling}
            options={BILLING_OPTIONS}
          />
          <FilterSelect label="Coupon" value={coupon} onChange={setCoupon} options={COUPON_OPTIONS} />
          <FilterInput label="From" type="date" value={from} onChange={setFrom} />
          <FilterInput label="To" type="date" value={to} onChange={setTo} />
        </div>
        <ExportButton href={`/api/admin/billing/transactions/export?${queryString}`} />
      </div>

      {totals ? (
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{formatIls(totals.paidAmountIls)}</span>{" "}
          collected across {totals.paidCount.toLocaleString()} paid transactions matching these
          filters.
        </p>
      ) : null}

      <ErrorBanner message={error} />

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState message="No transactions match these filters." />
        ) : (
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <Th>Date</Th>
                <Th>Employer</Th>
                <Th>Product</Th>
                <Th>Type</Th>
                <Th>Status</Th>
                <Th>Original</Th>
                <Th>Discount</Th>
                <Th>Paid</Th>
                <Th>Invoice</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((t) => (
                <tr key={t.id} className="transition hover:bg-slate-50">
                  <Td>{formatDateTime(t.completedAt ?? t.createdAt)}</Td>
                  <Td className="font-medium text-slate-900">
                    <Link
                      href={`/dashboard/admin/employers/${t.employerUserId}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {t.employerName ?? "—"}
                    </Link>
                  </Td>
                  <Td>{t.packageCode}</Td>
                  <Td>{t.orderType.replaceAll("_", " ")}</Td>
                  <Td>
                    <StatusBadge value={t.status === "COMPLETED" ? "PAID" : t.status} />
                  </Td>
                  <Td className={t.discountPercent ? "text-slate-500 line-through" : ""}>
                    {formatIls(t.originalPriceIls)}
                  </Td>
                  <Td>
                    {t.discountPercent ? (
                      <>
                        {t.discountPercent}%
                        {t.couponCode ? (
                          <span className="ml-1 font-mono text-xs text-slate-400">
                            {t.couponCode}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td className="font-medium text-slate-900">{formatIls(t.finalPriceIls)}</Td>
                  <Td>
                    {t.invoiceUrl ? (
                      <a
                        href={t.invoiceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-700 underline-offset-2 hover:underline"
                      >
                        {t.invoiceNumber ?? "Download"}
                      </a>
                    ) : (
                      (t.invoiceNumber ?? "—")
                    )}
                  </Td>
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

/* -------------------------------- Balances ------------------------------- */

type BalanceRow = {
  employerUserId: string;
  companyName: string | null;
  twoWeekOneTime: number;
  twoWeekMonthly: number;
  fourWeekOneTime: number;
  fourWeekMonthly: number;
  remaining: number;
  consumedTwoWeek: number;
  consumedFourWeek: number;
  grantedFree: number;
  dbSubscriptionActive: boolean;
  dbSubscriptionExpiresAt: string | null;
};

function BalancesTab() {
  const [q, setQ] = useState("");
  const [withCredits, setWithCredits] = useState("");

  const filters = useMemo(() => ({ q, withCredits }), [q, withCredits]);
  const { rows, loading, loadingMore, hasMore, loadMore, error } = useAdminList<BalanceRow>({
    endpoint: "/api/admin/billing/balances",
    itemsKey: "balances",
    filters,
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <FilterInput label="Search" value={q} onChange={setQ} placeholder="Company name…" />
        <FilterSelect
          label="Credits"
          value={withCredits}
          onChange={setWithCredits}
          options={[
            { value: "", label: "All employers" },
            { value: "yes", label: "Has remaining credits" },
          ]}
        />
      </div>

      <ErrorBanner message={error} />

      <p className="text-xs text-slate-400">
        Consumed counts are derived from published jobs of each duration — credit spend is not
        recorded as its own event.
      </p>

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
                <Th>Employer</Th>
                <Th>2 weeks (one-time)</Th>
                <Th>2 weeks (monthly)</Th>
                <Th>1 month (one-time)</Th>
                <Th>1 month (monthly)</Th>
                <Th>Remaining</Th>
                <Th>Consumed</Th>
                <Th>Granted free</Th>
                <Th>Database access</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((b) => (
                <tr key={b.employerUserId} className="transition hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">
                    <Link
                      href={`/dashboard/admin/employers/${b.employerUserId}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {b.companyName ?? "—"}
                    </Link>
                  </Td>
                  <Td>{b.twoWeekOneTime}</Td>
                  <Td>{b.twoWeekMonthly}</Td>
                  <Td>{b.fourWeekOneTime}</Td>
                  <Td>{b.fourWeekMonthly}</Td>
                  <Td className="font-medium text-slate-900">{b.remaining}</Td>
                  <Td>
                    {b.consumedTwoWeek + b.consumedFourWeek}
                    <span className="ml-1 text-xs text-slate-400">
                      ({b.consumedTwoWeek}·2w / {b.consumedFourWeek}·1m)
                    </span>
                  </Td>
                  <Td>{b.grantedFree}</Td>
                  <Td>
                    {b.dbSubscriptionActive ? (
                      <>
                        <StatusBadge value="ACTIVE" />
                        <span className="ml-1 text-xs text-slate-400">
                          {formatDate(b.dbSubscriptionExpiresAt)}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </Td>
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

/* ----------------------------- Subscriptions ----------------------------- */

type SubscriptionRow = {
  id: string;
  product: string;
  employerName: string | null;
  employerUserId: string;
  planLabel: string;
  monthlyPriceIls: number | null;
  postingsPerMonth: number | null;
  status: string;
  startedAt: string | null;
  renewsAt: string | null;
  endsAt: string | null;
  discountPercent: number | null;
};

function SubscriptionsTab() {
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");

  // This endpoint unions two tables and returns a single bounded page, so
  // it doesn't use the paginated list hook.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (product) params.set("product", product);
      if (status) params.set("status", status);
      if (q) params.set("q", q);
      fetch(`/api/admin/billing/subscriptions?${params}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
        .then((data) => {
          if (!cancelled) {
            setRows(data.subscriptions);
            setError(null);
          }
        })
        .catch(() => {
          if (!cancelled) setError("Could not load subscriptions.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [product, status, q]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <FilterInput label="Search" value={q} onChange={setQ} placeholder="Company name…" />
        <FilterSelect
          label="Product"
          value={product}
          onChange={setProduct}
          options={[
            { value: "", label: "All products" },
            { value: "AD_CREDITS", label: "Ad credits" },
            { value: "CANDIDATE_DATABASE", label: "Candidate database" },
          ]}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "All statuses" },
            { value: "ACTIVE", label: "Active" },
            { value: "CANCELLED", label: "Cancelled" },
            { value: "EXPIRED", label: "Expired" },
            { value: "PAYMENT_FAILED", label: "Payment failed" },
          ]}
        />
      </div>

      <ErrorBanner message={error} />

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState message="No subscriptions match these filters." />
        ) : (
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <Th>Employer</Th>
                <Th>Product</Th>
                <Th>Plan</Th>
                <Th>Monthly price</Th>
                <Th>Status</Th>
                <Th>Started</Th>
                <Th>Renews</Th>
                <Th>Ended</Th>
                <Th>Discount</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => (
                <tr key={`${s.product}-${s.id}`} className="transition hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">
                    <Link
                      href={`/dashboard/admin/employers/${s.employerUserId}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {s.employerName ?? "—"}
                    </Link>
                  </Td>
                  <Td>{s.product === "AD_CREDITS" ? "Ad credits" : "Candidate database"}</Td>
                  <Td>{s.planLabel}</Td>
                  <Td>{s.monthlyPriceIls != null ? formatIls(s.monthlyPriceIls) : "—"}</Td>
                  <Td>
                    <StatusBadge value={s.status} />
                  </Td>
                  <Td>{formatDate(s.startedAt)}</Td>
                  <Td>{formatDate(s.renewsAt)}</Td>
                  <Td>{formatDate(s.endsAt)}</Td>
                  <Td>{s.discountPercent != null ? `${s.discountPercent}%` : "—"}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* ------------------------------- Discounts ------------------------------- */

type DiscountRow = {
  id: string;
  employerName: string | null;
  employerUserId: string;
  discountPercent: number;
  startsAt: string;
  endsAt: string | null;
  active: boolean;
  reason: string;
  createdAt: string;
  createdByName: string;
};

function DiscountsTab() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");

  const filters = useMemo(() => ({ q, status }), [q, status]);
  const { rows, loading, loadingMore, hasMore, loadMore, error } = useAdminList<DiscountRow>({
    endpoint: "/api/admin/billing/discounts",
    itemsKey: "discounts",
    filters,
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <FilterInput label="Search" value={q} onChange={setQ} placeholder="Company or reason…" />
        <FilterSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "All" },
            { value: "ACTIVE", label: "Active" },
            { value: "INACTIVE", label: "Inactive" },
          ]}
        />
      </div>

      <ErrorBanner message={error} />

      <p className="text-xs text-slate-400">
        Superseded discounts are kept rather than overwritten, so this is the full history.
        Set or remove a discount from the employer&rsquo;s detail page.
      </p>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState message="No permanent discounts recorded." />
        ) : (
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <Th>Employer</Th>
                <Th>Discount</Th>
                <Th>Active</Th>
                <Th>Starts</Th>
                <Th>Ends</Th>
                <Th>Created by</Th>
                <Th>Created</Th>
                <Th>Reason</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((d) => (
                <tr key={d.id} className="align-top transition hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">
                    <Link
                      href={`/dashboard/admin/employers/${d.employerUserId}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {d.employerName ?? "—"}
                    </Link>
                  </Td>
                  <Td>{d.discountPercent}%</Td>
                  <Td>
                    <StatusBadge value={d.active ? "ACTIVE" : "INACTIVE"} />
                  </Td>
                  <Td>{formatDate(d.startsAt)}</Td>
                  <Td>{formatDate(d.endsAt)}</Td>
                  <Td>{d.createdByName}</Td>
                  <Td>{formatDate(d.createdAt)}</Td>
                  <Td className="max-w-xs whitespace-normal text-slate-600">{d.reason}</Td>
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

type BillingTab = "transactions" | "balances" | "subscriptions" | "discounts";

function BillingPageInner() {
  const [tab, setTab] = useState<BillingTab>("transactions");

  return (
    <div>
      <PageHeader title="Billing" subtitle="Transactions, balances, subscriptions and discounts" />
      <div className="space-y-4 p-6">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "transactions", label: "Transactions" },
            { value: "balances", label: "Posting balances" },
            { value: "subscriptions", label: "Subscriptions" },
            { value: "discounts", label: "Permanent discounts" },
          ]}
        />
        {tab === "transactions" ? <TransactionsTab /> : null}
        {tab === "balances" ? <BalancesTab /> : null}
        {tab === "subscriptions" ? <SubscriptionsTab /> : null}
        {tab === "discounts" ? <DiscountsTab /> : null}
      </div>
    </div>
  );
}

export default function AdminBillingPage() {
  return (
    <Suspense>
      <BillingPageInner />
    </Suspense>
  );
}
