import { prisma } from "./prisma";

/**
 * Marketplace KPI tiles for the admin dashboard (PRD §1.1).
 *
 * Two deliberate choices here:
 *
 *  1. Raw SQL with `COUNT(*) FILTER (WHERE …)` rather than ~25 separate
 *     Prisma `count()` calls. Each block is one round trip, which matters
 *     because the Supabase pooler used in development degrades badly under
 *     concurrent query bursts.
 *  2. The blocks are awaited sequentially, not with Promise.all, for the
 *     same reason. A dashboard that loads in 400ms instead of 150ms is a
 *     fine trade for one that doesn't intermittently time out.
 *
 * Postgres returns COUNT as bigint, which Prisma surfaces as JS BigInt —
 * hence `n()` on every field, since BigInt is not JSON-serialisable.
 */

function n(value: unknown): number {
  return typeof value === "bigint" ? Number(value) : Number(value ?? 0);
}

export type JobKpis = {
  activeJobs: number;
  activeTwoWeek: number;
  activeOneMonth: number;
  draftJobs: number;
  closedJobs: number;
  expiredJobs: number;
  pendingPaymentJobs: number;
};

export type EmployerKpis = {
  total: number;
  payingActive: number;
  payingInactive: number;
  neverPaid: number;
  stuckDraft: number;
  stuckCheckout: number;
  stuckPublishBlocked: number;
  stuckPaymentFailed: number;
};

export type CandidateKpis = {
  total: number;
  completeProfiles: number;
  incompleteProfiles: number;
  assessmentCompleted: number;
  videoUploaded: number;
  databaseOptIn: number;
  databaseOptOut: number;
};

export type DatabaseKpis = {
  databasePayers: number;
  activeSubscriptions: number;
  inactiveSubscriptions: number;
};

export type AdminKpis = {
  jobs: JobKpis;
  employers: EmployerKpis;
  candidates: CandidateKpis;
  database: DatabaseKpis;
};

/**
 * `adDuration` is stored in weeks: 2 = the two-week ad, 4 = the one-month
 * ad. Those are the only two products (PRD §3.2), so anything else is
 * legacy data and lands in neither tile.
 */
async function jobKpis(): Promise<JobKpis> {
  const [row] = await prisma.$queryRaw<Record<string, bigint>[]>`
    SELECT
      COUNT(*) FILTER (WHERE status = 'LIVE')                            AS "activeJobs",
      COUNT(*) FILTER (WHERE status = 'LIVE' AND "adDuration" = 2)       AS "activeTwoWeek",
      COUNT(*) FILTER (WHERE status = 'LIVE' AND "adDuration" = 4)       AS "activeOneMonth",
      COUNT(*) FILTER (WHERE status = 'DRAFT')                           AS "draftJobs",
      COUNT(*) FILTER (WHERE status = 'CLOSED')                          AS "closedJobs",
      COUNT(*) FILTER (WHERE status = 'EXPIRED')                         AS "expiredJobs",
      COUNT(*) FILTER (WHERE status = 'PENDING_PAYMENT')                 AS "pendingPaymentJobs"
    FROM "JobPosting"
  `;

  return {
    activeJobs: n(row?.activeJobs),
    activeTwoWeek: n(row?.activeTwoWeek),
    activeOneMonth: n(row?.activeOneMonth),
    draftJobs: n(row?.draftJobs),
    closedJobs: n(row?.closedJobs),
    expiredJobs: n(row?.expiredJobs),
    pendingPaymentJobs: n(row?.pendingPaymentJobs),
  };
}

/**
 * "Paying active" (PRD §1.1) is defined as: has completed at least one
 * payment, AND currently holds something they paid for — a live recurring
 * subscription, unspent posting credits, or a live job.
 *
 * "Paying inactive" is the exact complement: they paid before and hold
 * none of those now, which is the PRD's "did not renew / did not
 * republish" cohort.
 *
 * The four "stuck before payment" tiles are funnel stages, so they overlap
 * on purpose — one employer with a draft, an abandoned checkout and a
 * failed charge appears in three of them. They answer "how many are stuck
 * here", not "how do these partition".
 */
async function employerKpis(): Promise<EmployerKpis> {
  const [row] = await prisma.$queryRaw<Record<string, bigint>[]>`
    WITH e AS (
      SELECT
        ep.id,
        EXISTS (SELECT 1 FROM "PaymentOrder" po
                 WHERE po."employerId" = ep.id AND po.status = 'COMPLETED')       AS "hasPaid",
        EXISTS (SELECT 1 FROM "PaymentOrder" po
                 WHERE po."employerId" = ep.id AND po.status = 'PENDING')         AS "hasPendingOrder",
        EXISTS (SELECT 1 FROM "PaymentOrder" po
                 WHERE po."employerId" = ep.id AND po.status = 'FAILED')          AS "hasFailedOrder",
        EXISTS (SELECT 1 FROM "JobPosting" j
                 WHERE j."employerId" = ep.id AND j.status = 'LIVE')              AS "hasLiveJob",
        EXISTS (SELECT 1 FROM "JobPosting" j
                 WHERE j."employerId" = ep.id AND j.status = 'DRAFT')             AS "hasDraftJob",
        EXISTS (SELECT 1 FROM "JobPosting" j
                 WHERE j."employerId" = ep.id AND j.status = 'PENDING_PAYMENT')   AS "hasBlockedJob",
        COALESCE(asub.active, false)                                              AS "adSubActive",
        COALESCE(esub.active, false)                                              AS "dbSubActive",
        COALESCE(esub."postsTwoWeekOneTime", 0) + COALESCE(esub."postsTwoWeekMonthly", 0)
          + COALESCE(esub."postsFourWeekOneTime", 0) + COALESCE(esub."postsFourWeekMonthly", 0)
                                                                                  AS "credits"
      FROM "EmployerProfile" ep
      JOIN "User"                      eu   ON eu.id = ep."userId"
      LEFT JOIN "AdSubscription"       asub ON asub."employerId" = ep.id
      LEFT JOIN "EmployerSubscription" esub ON esub."employerId" = ep.id
      -- Deleted accounts are anonymised shells, not employers.
      WHERE eu.status <> 'DELETED'
    ),
    f AS (
      SELECT *,
        ("adSubActive" OR "dbSubActive" OR "credits" > 0 OR "hasLiveJob") AS "holdsSomething"
      FROM e
    )
    SELECT
      COUNT(*)                                                              AS "total",
      COUNT(*) FILTER (WHERE "hasPaid" AND "holdsSomething")                AS "payingActive",
      COUNT(*) FILTER (WHERE "hasPaid" AND NOT "holdsSomething")            AS "payingInactive",
      COUNT(*) FILTER (WHERE NOT "hasPaid")                                 AS "neverPaid",
      COUNT(*) FILTER (WHERE "hasDraftJob" AND NOT "hasPaid")               AS "stuckDraft",
      COUNT(*) FILTER (WHERE "hasPendingOrder")                             AS "stuckCheckout",
      COUNT(*) FILTER (WHERE "hasBlockedJob")                               AS "stuckPublishBlocked",
      COUNT(*) FILTER (WHERE "hasFailedOrder" AND NOT "hasPaid")            AS "stuckPaymentFailed"
    FROM f
  `;

  return {
    total: n(row?.total),
    payingActive: n(row?.payingActive),
    payingInactive: n(row?.payingInactive),
    neverPaid: n(row?.neverPaid),
    stuckDraft: n(row?.stuckDraft),
    stuckCheckout: n(row?.stuckCheckout),
    stuckPublishBlocked: n(row?.stuckPublishBlocked),
    stuckPaymentFailed: n(row?.stuckPaymentFailed),
  };
}

/**
 * LEFT JOIN, not INNER: a candidate who signed up but never created a
 * CandidateProfile row still counts in the total and still counts as an
 * incomplete profile. `IS NOT TRUE` rather than `= false` for the same
 * reason — it catches NULL from the outer join.
 */
async function candidateKpis(): Promise<CandidateKpis> {
  const [row] = await prisma.$queryRaw<Record<string, bigint>[]>`
    SELECT
      COUNT(*)                                                          AS "total",
      COUNT(*) FILTER (WHERE c."onboardingCompleted")                   AS "completeProfiles",
      COUNT(*) FILTER (WHERE c."onboardingCompleted" IS NOT TRUE)       AS "incompleteProfiles",
      COUNT(*) FILTER (WHERE c."assessmentStatus" <> 'NOT_STARTED')     AS "assessmentCompleted",
      COUNT(*) FILTER (WHERE c."introVideoUrl" IS NOT NULL)             AS "videoUploaded",
      COUNT(*) FILTER (WHERE c."databaseOptIn")                         AS "databaseOptIn",
      COUNT(*) FILTER (WHERE c."databaseOptIn" IS NOT TRUE)             AS "databaseOptOut"
    FROM "User" u
    LEFT JOIN "CandidateProfile" c ON c."userId" = u.id
    WHERE u.role = 'CANDIDATE' AND u.status <> 'DELETED'
  `;

  return {
    total: n(row?.total),
    completeProfiles: n(row?.completeProfiles),
    incompleteProfiles: n(row?.incompleteProfiles),
    assessmentCompleted: n(row?.assessmentCompleted),
    videoUploaded: n(row?.videoUploaded),
    databaseOptIn: n(row?.databaseOptIn),
    databaseOptOut: n(row?.databaseOptOut),
  };
}

/**
 * Candidate-database subscription tiles (PRD §1.1). These stay meaningful
 * while the database is still free — they simply read zero until the
 * free→paid switch date configured in system settings passes.
 *
 * "Inactive" counts only subscriptions that were once real (they have a
 * Stripe id or an expiry), so the default empty EmployerSubscription rows
 * created alongside a profile aren't miscounted as churn.
 */
async function databaseKpis(): Promise<DatabaseKpis> {
  const [subs] = await prisma.$queryRaw<Record<string, bigint>[]>`
    SELECT
      COUNT(*) FILTER (WHERE active)                                    AS "activeSubscriptions",
      COUNT(*) FILTER (WHERE NOT active
                         AND ("stripeDbSubscriptionId" IS NOT NULL
                              OR "expiresAt" IS NOT NULL))              AS "inactiveSubscriptions"
    FROM "EmployerSubscription"
  `;

  const [payers] = await prisma.$queryRaw<Record<string, bigint>[]>`
    SELECT COUNT(DISTINCT "employerId") AS "databasePayers"
    FROM "PaymentOrder"
    WHERE status = 'COMPLETED' AND "orderType" = 'SUBSCRIPTION'
  `;

  return {
    databasePayers: n(payers?.databasePayers),
    activeSubscriptions: n(subs?.activeSubscriptions),
    inactiveSubscriptions: n(subs?.inactiveSubscriptions),
  };
}

export async function getAdminKpis(): Promise<AdminKpis> {
  // Sequential on purpose — see the note at the top of this file.
  const jobs = await jobKpis();
  const employers = await employerKpis();
  const candidates = await candidateKpis();
  const database = await databaseKpis();
  return { jobs, employers, candidates, database };
}
