import { prisma } from "./prisma";

/**
 * Smart marketplace lists (PRD §2) — "where does an admin need to
 * intervene?"
 *
 * The PRD explicitly says no hard threshold is required for a first
 * version and that ratio-based or relative-outlier logic is fine, so the
 * knobs below are named constants rather than magic numbers scattered
 * through SQL. They are starting points, meant to be tuned once there is
 * real traffic to calibrate against.
 *
 * One honest caveat, surfaced in the UI as well: `JobPosting.viewsCount`
 * was never written to before Phase 2 and candidate profile views did not
 * exist at all. Every view-based list therefore reads empty until new
 * traffic accumulates. Match- and application-based lists work
 * immediately, because that data has always been recorded.
 */

/** Ignore jobs with too little traffic to draw a conclusion from. */
const MIN_VIEWS_FOR_CONVERSION = 10;
/** Below this views→applications rate, a job is "converting poorly". */
const LOW_APPLICATION_RATE = 0.05;
/** A job needs at least this many strong matches before low applications is notable. */
const MIN_STRONG_MATCHES = 5;
/** Below this matches→applications rate, strong matching isn't converting. */
const LOW_MATCH_CONVERSION = 0.2;
/** A job is "mostly low matches" when this share of its matches are under 50%. */
const MOSTLY_LOW_MATCH_SHARE = 0.7;
/** Minimum matches before the match-quality distribution means anything. */
const MIN_MATCHES_FOR_DISTRIBUTION = 5;
/** Candidate profile views above which low invites is notable. */
const MIN_PROFILE_VIEWS = 5;
/** Candidate profile views below which the profile is "barely seen". */
const LOW_PROFILE_VIEWS = 2;

const LIST_LIMIT = 10;

function n(value: unknown): number {
  return typeof value === "bigint" ? Number(value) : Number(value ?? 0);
}

export type AttentionJob = {
  id: string;
  title: string;
  companyName: string | null;
  views: number;
  matches: number;
  strongMatches: number;
  lowMatches: number;
  applications: number;
  invites: number;
  /** Why this row is in the list, shown as the "signal" column. */
  signal: string;
};

export type AttentionCandidate = {
  id: string;
  userId: string;
  fullName: string;
  views: number;
  invites: number;
  applications: number;
  signal: string;
};

export type SmartLists = {
  jobsHighViewsLowApplications: AttentionJob[];
  jobsHighMatchesLowApplications: AttentionJob[];
  jobsMostlyLowMatches: AttentionJob[];
  candidatesHighViewsLowInvites: AttentionCandidate[];
  candidatesLowViews: AttentionCandidate[];
  topJobs: AttentionJob[];
  topCandidates: AttentionCandidate[];
  /** True while no view data has accumulated yet — the UI explains why. */
  viewTrackingEmpty: boolean;
};

/**
 * Per-job counts of matches by PRD §2.1's buckets (0–49 / 50–69 / 70+),
 * plus applications, invites and views. Every job list below is a
 * different filter over this same shape, so it is expressed once.
 */
const JOB_STATS_CTE = `
  WITH stats AS (
    SELECT
      j.id,
      j.title,
      j."viewsCount"                                                        AS views,
      ep."companyName",
      COALESCE(m.total, 0)                                                  AS matches,
      COALESCE(m.strong, 0)                                                 AS "strongMatches",
      COALESCE(m.low, 0)                                                    AS "lowMatches",
      COALESCE(a.total, 0)                                                  AS applications,
      COALESCE(i.total, 0)                                                  AS invites
    FROM "JobPosting" j
    JOIN "EmployerProfile" ep ON ep.id = j."employerId"
    LEFT JOIN (
      SELECT "jobId",
             COUNT(*)                                        AS total,
             COUNT(*) FILTER (WHERE "scorePercent" >= 70)     AS strong,
             COUNT(*) FILTER (WHERE "scorePercent" < 50)      AS low
      FROM "CandidateJobMatch" GROUP BY "jobId"
    ) m ON m."jobId" = j.id
    LEFT JOIN (
      SELECT "jobId", COUNT(*) AS total FROM "Application" GROUP BY "jobId"
    ) a ON a."jobId" = j.id
    LEFT JOIN (
      SELECT "jobId", COUNT(*) AS total FROM "Invitation" GROUP BY "jobId"
    ) i ON i."jobId" = j.id
    WHERE j.status = 'LIVE'
  )
`;

type JobStatsRow = {
  id: string;
  title: string;
  companyName: string | null;
  views: bigint | number;
  matches: bigint | number;
  strongMatches: bigint | number;
  lowMatches: bigint | number;
  applications: bigint | number;
  invites: bigint | number;
};

function toJob(row: JobStatsRow, signal: string): AttentionJob {
  return {
    id: row.id,
    title: row.title,
    companyName: row.companyName,
    views: n(row.views),
    matches: n(row.matches),
    strongMatches: n(row.strongMatches),
    lowMatches: n(row.lowMatches),
    applications: n(row.applications),
    invites: n(row.invites),
    signal,
  };
}

/** §2.1 — many views, few applications. Weak content or unclear offer. */
async function jobsHighViewsLowApplications(): Promise<AttentionJob[]> {
  const rows = await prisma.$queryRawUnsafe<JobStatsRow[]>(
    `${JOB_STATS_CTE}
     SELECT * FROM stats
     WHERE views >= $1 AND applications < views * $2
     ORDER BY views DESC
     LIMIT $3`,
    MIN_VIEWS_FOR_CONVERSION,
    LOW_APPLICATION_RATE,
    LIST_LIMIT,
  );
  return rows.map((r) =>
    toJob(
      r,
      `${n(r.views)} views → ${n(r.applications)} applications`,
    ),
  );
}

/** §2.1 — matching is working, the offer itself isn't converting. */
async function jobsHighMatchesLowApplications(): Promise<AttentionJob[]> {
  const rows = await prisma.$queryRawUnsafe<JobStatsRow[]>(
    `${JOB_STATS_CTE}
     SELECT * FROM stats
     WHERE "strongMatches" >= $1 AND applications < "strongMatches" * $2
     ORDER BY "strongMatches" DESC
     LIMIT $3`,
    MIN_STRONG_MATCHES,
    LOW_MATCH_CONVERSION,
    LIST_LIMIT,
  );
  return rows.map((r) =>
    toJob(r, `${n(r.strongMatches)} matches at 70%+ → ${n(r.applications)} applications`),
  );
}

/** §2.1 — criteria too strict, salary missing, or poor targeting. */
async function jobsMostlyLowMatches(): Promise<AttentionJob[]> {
  const rows = await prisma.$queryRawUnsafe<JobStatsRow[]>(
    `${JOB_STATS_CTE}
     SELECT * FROM stats
     WHERE matches >= $1 AND "lowMatches" >= matches * $2
     ORDER BY matches DESC
     LIMIT $3`,
    MIN_MATCHES_FOR_DISTRIBUTION,
    MOSTLY_LOW_MATCH_SHARE,
    LIST_LIMIT,
  );
  return rows.map((r) => {
    const total = n(r.matches);
    const low = n(r.lowMatches);
    const share = total > 0 ? Math.round((low / total) * 100) : 0;
    return toJob(r, `${share}% of ${total} matches are under 50%`);
  });
}

/** §2.3 — top jobs by views, invites sent and applications received. */
async function topJobs(): Promise<AttentionJob[]> {
  const rows = await prisma.$queryRawUnsafe<JobStatsRow[]>(
    `${JOB_STATS_CTE}
     SELECT * FROM stats
     WHERE views > 0 OR applications > 0 OR invites > 0
     ORDER BY applications DESC, invites DESC, views DESC
     LIMIT $1`,
    LIST_LIMIT,
  );
  return rows.map((r) =>
    toJob(
      r,
      `${n(r.applications)} applications · ${n(r.invites)} invites · ${n(r.views)} views`,
    ),
  );
}

/**
 * Per-candidate views / invites / applications. Views are summed from
 * CandidateProfileView.viewCount — see that model for why it stores a
 * counter per employer rather than one row per hit.
 */
const CANDIDATE_STATS_CTE = `
  WITH stats AS (
    SELECT
      c.id,
      c."userId",
      u."fullName",
      COALESCE(v.total, 0)  AS views,
      COALESCE(i.total, 0)  AS invites,
      COALESCE(a.total, 0)  AS applications
    FROM "CandidateProfile" c
    JOIN "User" u ON u.id = c."userId"
    LEFT JOIN (
      SELECT "candidateId", SUM("viewCount") AS total
      FROM "CandidateProfileView" GROUP BY "candidateId"
    ) v ON v."candidateId" = c.id
    LEFT JOIN (
      SELECT "candidateId", COUNT(*) AS total FROM "Invitation" GROUP BY "candidateId"
    ) i ON i."candidateId" = c.id
    LEFT JOIN (
      SELECT "candidateId", COUNT(*) AS total FROM "Application" GROUP BY "candidateId"
    ) a ON a."candidateId" = c.id
    WHERE u.status = 'ACTIVE' AND c."onboardingCompleted" = true
  )
`;

type CandidateStatsRow = {
  id: string;
  userId: string;
  fullName: string;
  views: bigint | number;
  invites: bigint | number;
  applications: bigint | number;
};

function toCandidate(row: CandidateStatsRow, signal: string): AttentionCandidate {
  return {
    id: row.id,
    userId: row.userId,
    fullName: row.fullName,
    views: n(row.views),
    invites: n(row.invites),
    applications: n(row.applications),
    signal,
  };
}

/** §2.2 — profile gets seen but doesn't convert into invites. */
async function candidatesHighViewsLowInvites(): Promise<AttentionCandidate[]> {
  const rows = await prisma.$queryRawUnsafe<CandidateStatsRow[]>(
    `${CANDIDATE_STATS_CTE}
     SELECT * FROM stats
     WHERE views >= $1 AND (invites + applications) = 0
     ORDER BY views DESC
     LIMIT $2`,
    MIN_PROFILE_VIEWS,
    LIST_LIMIT,
  );
  return rows.map((r) => toCandidate(r, `${n(r.views)} views → no invites or applications`));
}

/** §2.2 — barely visible at all. */
async function candidatesLowViews(): Promise<AttentionCandidate[]> {
  const rows = await prisma.$queryRawUnsafe<CandidateStatsRow[]>(
    `${CANDIDATE_STATS_CTE}
     SELECT * FROM stats
     WHERE views <= $1
     ORDER BY views ASC, applications ASC
     LIMIT $2`,
    LOW_PROFILE_VIEWS,
    LIST_LIMIT,
  );
  return rows.map((r) => toCandidate(r, `only ${n(r.views)} profile views`));
}

/** §2.3 — top candidates by profile views, invites received, applications. */
async function topCandidates(): Promise<AttentionCandidate[]> {
  const rows = await prisma.$queryRawUnsafe<CandidateStatsRow[]>(
    `${CANDIDATE_STATS_CTE}
     SELECT * FROM stats
     WHERE views > 0 OR invites > 0 OR applications > 0
     ORDER BY invites DESC, applications DESC, views DESC
     LIMIT $1`,
    LIST_LIMIT,
  );
  return rows.map((r) =>
    toCandidate(
      r,
      `${n(r.invites)} invites · ${n(r.applications)} applications · ${n(r.views)} views`,
    ),
  );
}

export async function getSmartLists(): Promise<SmartLists> {
  // Sequential for the same pooler reason as lib/admin-metrics.ts.
  const jobsHighViews = await jobsHighViewsLowApplications();
  const jobsHighMatches = await jobsHighMatchesLowApplications();
  const jobsLowMatches = await jobsMostlyLowMatches();
  const candidatesHighViews = await candidatesHighViewsLowInvites();
  const candidatesLow = await candidatesLowViews();
  const jobsTop = await topJobs();
  const candidatesTop = await topCandidates();

  const [viewRow] = await prisma.$queryRaw<Record<string, bigint>[]>`
    SELECT
      (SELECT COALESCE(SUM("viewsCount"), 0) FROM "JobPosting")            AS "jobViews",
      (SELECT COUNT(*) FROM "CandidateProfileView")                        AS "profileViews"
  `;

  return {
    jobsHighViewsLowApplications: jobsHighViews,
    jobsHighMatchesLowApplications: jobsHighMatches,
    jobsMostlyLowMatches: jobsLowMatches,
    candidatesHighViewsLowInvites: candidatesHighViews,
    candidatesLowViews: candidatesLow,
    topJobs: jobsTop,
    topCandidates: candidatesTop,
    viewTrackingEmpty: n(viewRow?.jobViews) === 0 && n(viewRow?.profileViews) === 0,
  };
}
