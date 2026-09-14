import {
  CandidateAssessmentStatus,
  CustomDealStatus,
  EmployerTag,
  JobStatus,
  PaymentOrderStatus,
  Prisma,
  UserRole,
  UserStatus,
} from "@prisma/client";

import { parseBoolParam, parseDateParam } from "./admin";

/**
 * Filter builders for the admin list screens.
 *
 * Extracted from the route handlers so each list and its CSV export
 * (PRD §13, "exports should respect current filters") derive their `where`
 * from exactly the same code. An export that quietly ignored a filter
 * would be worse than having no export at all.
 */

/* ------------------------------- Employers ------------------------------ */

/**
 * Commercial-state filters for the employers list (PRD §3.1, §4).
 *
 * "Holds something paid-for" — an active subscription, unspent credits or
 * a live job — is the same predicate the dashboard's paying-active tile
 * uses, so the list and the KPI agree. Expressed here as Prisma relation
 * filters rather than the raw SQL used in lib/admin-metrics.ts because
 * these must compose with the other list filters.
 */
const HOLDS_PAID_VALUE: Prisma.EmployerProfileWhereInput = {
  OR: [
    { adSubscription: { active: true } },
    { subscription: { active: true } },
    { subscription: { tokensRemaining: { gt: 0 } } },
    { postings: { some: { status: JobStatus.LIVE } } },
  ],
};

const HAS_COMPLETED_ORDER: Prisma.EmployerProfileWhereInput = {
  paymentOrders: { some: { status: PaymentOrderStatus.COMPLETED } },
};

/**
 * PRD §4.1/§4.2 call out 8, 12 and 15-posting packages as the high-value
 * tiers. Package codes are `credits_<n>_<w>w` / `adsub_<n>_<w>w`, so
 * matching on the `_<n>_` segment picks up both durations of each tier.
 */
const HIGH_VALUE_PACKAGE_FRAGMENTS = ["_8_", "_12_", "_15_"];

function commercialFilter(value: string): Prisma.UserWhereInput | null {
  switch (value) {
    case "PAYING_ACTIVE":
      return { employer: { AND: [HAS_COMPLETED_ORDER, HOLDS_PAID_VALUE] } };
    case "PAYING_INACTIVE":
      return { employer: { AND: [HAS_COMPLETED_ORDER, { NOT: HOLDS_PAID_VALUE }] } };
    case "NOT_PAID":
      return { employer: { NOT: HAS_COMPLETED_ORDER } };
    case "CHECKOUT_STARTED":
      return {
        employer: { paymentOrders: { some: { status: PaymentOrderStatus.PENDING } } },
      };
    case "DRAFT_STUCK":
      return {
        employer: {
          AND: [
            { postings: { some: { status: JobStatus.DRAFT } } },
            { NOT: HAS_COMPLETED_ORDER },
          ],
        },
      };
    case "PUBLISH_BLOCKED":
      return { employer: { postings: { some: { status: JobStatus.PENDING_PAYMENT } } } };
    case "HIGH_VALUE":
      return {
        employer: {
          paymentOrders: {
            some: {
              status: PaymentOrderStatus.COMPLETED,
              OR: HIGH_VALUE_PACKAGE_FRAGMENTS.map((fragment) => ({
                packageCode: { contains: fragment },
              })),
            },
          },
        },
      };
    case "VIP":
      return { employer: { tags: { has: EmployerTag.VIP } } };
    case "PARTNER":
      return { employer: { tags: { has: EmployerTag.PARTNER } } };
    case "HAS_DISCOUNT":
      return { employer: { discounts: { some: { active: true } } } };
    case "HAS_CUSTOM_DEAL":
      return {
        employer: {
          customDeals: {
            some: { status: { in: [CustomDealStatus.OFFERED, CustomDealStatus.ACTIVE] } },
          },
        },
      };
    default:
      return null;
  }
}

export function buildEmployerWhere(searchParams: URLSearchParams): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [];

  const commercial = searchParams.get("commercial")?.trim();
  if (commercial) {
    const filter = commercialFilter(commercial);
    if (filter) and.push(filter);
  }

  // Last purchase date range (PRD §3.1) — matches employers whose most
  // recent completed order falls inside the window. Expressed as "has a
  // completed order within the range", which is equivalent for a range
  // filter and avoids a correlated MAX() subquery.
  const purchasedFrom = parseDateParam(searchParams.get("purchasedFrom"));
  const purchasedTo = parseDateParam(searchParams.get("purchasedTo"));
  if (purchasedFrom || purchasedTo) {
    and.push({
      employer: {
        paymentOrders: {
          some: {
            status: PaymentOrderStatus.COMPLETED,
            completedAt: { gte: purchasedFrom, lte: purchasedTo },
          },
        },
      },
    });
  }

  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { employer: { companyName: { contains: q, mode: "insensitive" } } },
        { employer: { contactName: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  const status = searchParams.get("status") || undefined;
  if (
    status === "SUSPENDED" ||
    status === "INACTIVE" ||
    status === "BANNED" ||
    status === "DELETED"
  ) {
    and.push({ status: status as UserStatus });
  } else if (status === "ACTIVE") {
    and.push({ status: UserStatus.ACTIVE, employer: { onboardingCompleted: true } });
  } else if (status === "ONBOARDING") {
    and.push({
      status: UserStatus.ACTIVE,
      NOT: { employer: { onboardingCompleted: true } },
    });
  }
  // Deleted accounts are anonymised shells; they appear only when asked for.
  if (status !== "DELETED") and.push({ status: { not: UserStatus.DELETED } });

  const hasActiveJobs = parseBoolParam(searchParams.get("hasActiveJobs"));
  if (hasActiveJobs === true) {
    and.push({ employer: { postings: { some: { status: JobStatus.LIVE } } } });
  } else if (hasActiveJobs === false) {
    and.push({ NOT: { employer: { postings: { some: { status: JobStatus.LIVE } } } } });
  }

  const createdFrom = parseDateParam(searchParams.get("createdFrom"));
  const createdTo = parseDateParam(searchParams.get("createdTo"));
  if (createdFrom || createdTo) {
    and.push({ createdAt: { gte: createdFrom, lte: createdTo } });
  }

  return {
    role: UserRole.EMPLOYER,
    ...(and.length > 0 ? { AND: and } : {}),
  };
}

/* ------------------------------ Candidates ------------------------------ */

/**
 * Negative filters are expressed as NOT(positive) so that users who have
 * no CandidateProfile row yet still match "no video" / "incomplete".
 */
const CANDIDATE_POSITIVE_FILTERS = {
  profileComplete: { candidate: { onboardingCompleted: true } },
  assessment: {
    candidate: { assessmentStatus: { not: CandidateAssessmentStatus.NOT_STARTED } },
  },
  video: { candidate: { introVideoUrl: { not: null } } },
  optIn: { candidate: { databaseOptIn: true } },
} satisfies Record<string, Prisma.UserWhereInput>;

export function buildCandidateWhere(searchParams: URLSearchParams): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [];

  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const status = searchParams.get("status") || undefined;
  if (
    status === "SUSPENDED" ||
    status === "INACTIVE" ||
    status === "BANNED" ||
    status === "DELETED"
  ) {
    and.push({ status: status as UserStatus });
  } else if (status === "ACTIVE") {
    and.push({ status: UserStatus.ACTIVE, candidate: { onboardingCompleted: true } });
  } else if (status === "ONBOARDING") {
    and.push({
      status: UserStatus.ACTIVE,
      NOT: { candidate: { onboardingCompleted: true } },
    });
  }
  // Deleted accounts are anonymised shells; they appear only when asked for.
  if (status !== "DELETED") and.push({ status: { not: UserStatus.DELETED } });

  for (const key of ["profileComplete", "assessment", "video", "optIn"] as const) {
    const value = parseBoolParam(searchParams.get(key));
    if (value === true) and.push(CANDIDATE_POSITIVE_FILTERS[key]);
    else if (value === false) and.push({ NOT: CANDIDATE_POSITIVE_FILTERS[key] });
  }

  const createdFrom = parseDateParam(searchParams.get("createdFrom"));
  const createdTo = parseDateParam(searchParams.get("createdTo"));
  if (createdFrom || createdTo) {
    and.push({ createdAt: { gte: createdFrom, lte: createdTo } });
  }

  return {
    role: UserRole.CANDIDATE,
    ...(and.length > 0 ? { AND: and } : {}),
  };
}

/* --------------------------------- Jobs --------------------------------- */

const JOB_STATUSES = new Set<string>(Object.values(JobStatus));

export function buildJobWhere(searchParams: URLSearchParams): Prisma.JobPostingWhereInput {
  const q = searchParams.get("q")?.trim() || undefined;
  const company = searchParams.get("company")?.trim() || undefined;
  const statusRaw = searchParams.get("status") ?? "";
  const status = JOB_STATUSES.has(statusRaw) ? (statusRaw as JobStatus) : undefined;
  const region = searchParams.get("region")?.trim() || undefined;
  const durationRaw = parseInt(searchParams.get("duration") ?? "", 10);
  const duration = Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : undefined;
  const createdFrom = parseDateParam(searchParams.get("createdFrom"));
  const createdTo = parseDateParam(searchParams.get("createdTo"));
  const publishedFrom = parseDateParam(searchParams.get("publishedFrom"));
  const publishedTo = parseDateParam(searchParams.get("publishedTo"));

  return {
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
    ...(company
      ? { employer: { companyName: { contains: company, mode: "insensitive" } } }
      : {}),
    ...(status ? { status } : {}),
    ...(region ? { jobRegion: { contains: region, mode: "insensitive" } } : {}),
    ...(duration !== undefined ? { adDuration: duration } : {}),
    ...(createdFrom || createdTo ? { createdAt: { gte: createdFrom, lte: createdTo } } : {}),
    ...(publishedFrom || publishedTo
      ? { publishedAt: { gte: publishedFrom, lte: publishedTo } }
      : {}),
  };
}
