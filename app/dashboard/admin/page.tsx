"use client";

/**
 * Admin dashboard — marketplace KPIs (PRD §1) and smart lists (PRD §2).
 *
 * Every tile and every list row deep-links into the relevant admin view,
 * which is the point of the screen: it should answer "where do I need to
 * intervene?" and then take you there.
 */

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  SectionTitle,
  StatTile,
  Td,
  Th,
} from "./components/ui";

type Kpis = {
  jobs: {
    activeJobs: number;
    activeTwoWeek: number;
    activeOneMonth: number;
    draftJobs: number;
    closedJobs: number;
    expiredJobs: number;
    pendingPaymentJobs: number;
  };
  employers: {
    total: number;
    payingActive: number;
    payingInactive: number;
    neverPaid: number;
    stuckDraft: number;
    stuckCheckout: number;
    stuckPublishBlocked: number;
    stuckPaymentFailed: number;
  };
  candidates: {
    total: number;
    completeProfiles: number;
    incompleteProfiles: number;
    assessmentCompleted: number;
    videoUploaded: number;
    databaseOptIn: number;
    databaseOptOut: number;
  };
  database: {
    databasePayers: number;
    activeSubscriptions: number;
    inactiveSubscriptions: number;
  };
};

type AttentionJob = {
  id: string;
  title: string;
  companyName: string | null;
  signal: string;
};

type AttentionCandidate = {
  id: string;
  userId: string;
  fullName: string;
  signal: string;
};

type Lists = {
  jobsHighViewsLowApplications: AttentionJob[];
  jobsHighMatchesLowApplications: AttentionJob[];
  jobsMostlyLowMatches: AttentionJob[];
  candidatesHighViewsLowInvites: AttentionCandidate[];
  candidatesLowViews: AttentionCandidate[];
  topJobs: AttentionJob[];
  topCandidates: AttentionCandidate[];
  viewTrackingEmpty: boolean;
};

function JobList({ title, purpose, rows }: {
  title: string;
  purpose: string;
  rows: AttentionJob[];
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{purpose}</p>
      </div>
      {rows.length === 0 ? (
        <EmptyState message="Nothing needs attention here." />
      ) : (
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <Th>Job</Th>
              <Th>Company</Th>
              <Th>Signal</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-slate-50">
                <Td className="w-full max-w-0 truncate font-medium text-slate-900">
                  <Link
                    href={`/dashboard/admin/jobs/${r.id}`}
                    title={r.title}
                    className="underline-offset-2 hover:underline"
                  >
                    {r.title}
                  </Link>
                </Td>
                <Td>{r.companyName ?? "-"}</Td>
                <Td className="text-slate-500">{r.signal}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function CandidateList({ title, purpose, rows }: {
  title: string;
  purpose: string;
  rows: AttentionCandidate[];
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{purpose}</p>
      </div>
      {rows.length === 0 ? (
        <EmptyState message="Nothing needs attention here." />
      ) : (
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <Th>Candidate</Th>
              <Th>Signal</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-slate-50">
                <Td className="w-full max-w-0 truncate font-medium text-slate-900">
                  <Link
                    href={`/dashboard/admin/candidates/${r.userId}`}
                    title={r.fullName}
                    className="underline-offset-2 hover:underline"
                  >
                    {r.fullName}
                  </Link>
                </Td>
                <Td className="text-slate-500">{r.signal}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default function AdminDashboardPage() {
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [lists, setLists] = useState<Lists | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/dashboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((data) => {
        if (cancelled) return;
        setKpis(data.kpis);
        setLists(data.lists);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load the dashboard. Try refreshing.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div>
        <PageHeader title="Dashboard" subtitle="Marketplace overview" />
        <div className="p-6">
          <ErrorBanner message={error} />
        </div>
      </div>
    );
  }

  if (!kpis || !lists) {
    return (
      <div>
        <PageHeader title="Dashboard" subtitle="Marketplace overview" />
        <div className="flex justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Marketplace overview and operational KPIs" />

      <div className="space-y-6 p-6">
        {/* ---------------------------- §1.1 Jobs --------------------------- */}
        <section className="space-y-2">
          <SectionTitle>Jobs</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <StatTile
              label="Active jobs"
              value={kpis.jobs.activeJobs}
              href="/dashboard/admin/jobs?status=LIVE"
            />
            <StatTile
              label="Active · 2 weeks"
              value={kpis.jobs.activeTwoWeek}
              href="/dashboard/admin/jobs?status=LIVE&duration=2"
            />
            <StatTile
              label="Active · 1 month"
              value={kpis.jobs.activeOneMonth}
              href="/dashboard/admin/jobs?status=LIVE&duration=4"
            />
            <StatTile
              label="Draft"
              value={kpis.jobs.draftJobs}
              hint={`${kpis.jobs.pendingPaymentJobs} awaiting payment`}
              href="/dashboard/admin/jobs?status=DRAFT"
            />
            <StatTile
              label="Closed"
              value={kpis.jobs.closedJobs}
              href="/dashboard/admin/jobs?status=CLOSED"
            />
            <StatTile
              label="Expired"
              value={kpis.jobs.expiredJobs}
              href="/dashboard/admin/jobs?status=EXPIRED"
            />
          </div>
        </section>

        {/* -------------------------- §1.1 Employers ------------------------ */}
        <section className="space-y-2">
          <SectionTitle>Employers</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            <StatTile
              label="Total employers"
              value={kpis.employers.total}
              href="/dashboard/admin/employers"
            />
            <StatTile
              label="Paying - active"
              value={kpis.employers.payingActive}
              hint="Live subscription, credits or job"
              href="/dashboard/admin/employers?commercial=PAYING_ACTIVE"
            />
            <StatTile
              label="Paying - lapsed"
              value={kpis.employers.payingInactive}
              hint="Paid before, nothing active now"
              href="/dashboard/admin/employers?commercial=PAYING_INACTIVE"
            />
            <StatTile
              label="Never paid"
              value={kpis.employers.neverPaid}
              href="/dashboard/admin/employers?commercial=NOT_PAID"
            />
          </div>
          <p className="pt-1 text-xs text-slate-400">
            Stuck before payment - these stages overlap; one employer can appear in several.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label="Draft created"
              value={kpis.employers.stuckDraft}
              href="/dashboard/admin/employers?commercial=DRAFT_STUCK"
            />
            <StatTile
              label="Checkout started"
              value={kpis.employers.stuckCheckout}
              href="/dashboard/admin/employers?commercial=CHECKOUT_STARTED"
            />
            <StatTile
              label="Publish blocked"
              value={kpis.employers.stuckPublishBlocked}
              href="/dashboard/admin/jobs?status=PENDING_PAYMENT"
            />
            <StatTile label="Payment failed" value={kpis.employers.stuckPaymentFailed} />
          </div>
        </section>

        {/* -------------------------- §1.1 Candidates ----------------------- */}
        <section className="space-y-2">
          <SectionTitle>Candidates</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            <StatTile
              label="Total"
              value={kpis.candidates.total}
              href="/dashboard/admin/candidates"
            />
            <StatTile
              label="Complete profiles"
              value={kpis.candidates.completeProfiles}
              href="/dashboard/admin/candidates?profileComplete=yes"
            />
            <StatTile
              label="Incomplete"
              value={kpis.candidates.incompleteProfiles}
              href="/dashboard/admin/candidates?profileComplete=no"
            />
            <StatTile
              label="Assessment done"
              value={kpis.candidates.assessmentCompleted}
              href="/dashboard/admin/candidates?assessment=yes"
            />
            <StatTile
              label="Video uploaded"
              value={kpis.candidates.videoUploaded}
              href="/dashboard/admin/candidates?video=yes"
            />
            <StatTile
              label="Database opt-in"
              value={kpis.candidates.databaseOptIn}
              href="/dashboard/admin/candidates?optIn=yes"
            />
            <StatTile
              label="Database opt-out"
              value={kpis.candidates.databaseOptOut}
              href="/dashboard/admin/candidates?optIn=no"
            />
          </div>
        </section>

        {/* ---------------------- §1.1 Candidate database -------------------- */}
        <section className="space-y-2">
          <SectionTitle>Candidate database</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label="Database payers" value={kpis.database.databasePayers} />
            <StatTile label="Active subscriptions" value={kpis.database.activeSubscriptions} />
            <StatTile
              label="Inactive / expired"
              value={kpis.database.inactiveSubscriptions}
            />
          </div>
        </section>

        {/* ------------------------ §2 Smart lists -------------------------- */}
        <section className="space-y-3">
          <SectionTitle>Needs attention</SectionTitle>

          {lists.viewTrackingEmpty ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              View tracking started with Phase 2, so no view data has accumulated yet. The
              view-based lists below stay empty until jobs and profiles pick up new traffic.
              Match- and application-based lists are accurate now.
            </p>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-2">
            <JobList
              title="High views, low applications"
              purpose="Weak content, unclear salary, or unattractive conditions."
              rows={lists.jobsHighViewsLowApplications}
            />
            <JobList
              title="High matches, low applications"
              purpose="Matching works; the offer itself isn't converting."
              rows={lists.jobsHighMatchesLowApplications}
            />
            <JobList
              title="Mostly low matches"
              purpose="Criteria too strict, missing salary, or poor targeting."
              rows={lists.jobsMostlyLowMatches}
            />
            <CandidateList
              title="Viewed but not invited"
              purpose="Profile is seen but isn't convincing employers."
              rows={lists.candidatesHighViewsLowInvites}
            />
            <CandidateList
              title="Barely viewed"
              purpose="Incomplete profile, narrow criteria, or too few matching jobs."
              rows={lists.candidatesLowViews}
            />
          </div>
        </section>

        {/* --------------------------- §2.3 Stars --------------------------- */}
        <section className="space-y-3">
          <SectionTitle>Top performers</SectionTitle>
          <div className="grid gap-4 xl:grid-cols-2">
            <JobList
              title="Top jobs"
              purpose="Ranked by applications, then invites, then views."
              rows={lists.topJobs}
            />
            <CandidateList
              title="Top candidates"
              purpose="Ranked by invites received, then applications, then profile views."
              rows={lists.topCandidates}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
