import { Prisma, ReportStatus, ReportTargetType } from "@prisma/client";

/**
 * Reports inbox query helpers (PRD §8). Shared by the list route and the
 * CSV export so a filtered view and its export cannot disagree.
 */

export const REPORT_STATUS_VALUES = [
  ReportStatus.NEW,
  ReportStatus.IN_REVIEW,
  ReportStatus.RESOLVED,
  ReportStatus.DISMISSED,
] as const;

export const REPORT_TARGET_TYPE_VALUES = [
  ReportTargetType.CANDIDATE,
  ReportTargetType.EMPLOYER,
  ReportTargetType.JOB,
] as const;

/** Fields selected for both the list and the export, so they stay in sync. */
export const REPORT_LIST_SELECT = {
  id: true,
  targetType: true,
  reason: true,
  details: true,
  status: true,
  createdAt: true,
  handledAt: true,
  reporter: { select: { id: true, fullName: true, email: true, role: true } },
  handledBy: { select: { fullName: true, email: true } },
  targetCandidate: {
    select: { id: true, userId: true, user: { select: { fullName: true } } },
  },
  targetEmployer: {
    select: { id: true, userId: true, companyName: true },
  },
  targetJob: { select: { id: true, title: true } },
} satisfies Prisma.ReportSelect;

export type ReportListRow = Prisma.ReportGetPayload<{ select: typeof REPORT_LIST_SELECT }>;

export function buildReportWhere(searchParams: URLSearchParams): Prisma.ReportWhereInput {
  const and: Prisma.ReportWhereInput[] = [];

  const status = searchParams.get("status")?.trim();
  if (status && (REPORT_STATUS_VALUES as readonly string[]).includes(status)) {
    and.push({ status: status as ReportStatus });
  }

  const targetType = searchParams.get("targetType")?.trim();
  if (targetType && (REPORT_TARGET_TYPE_VALUES as readonly string[]).includes(targetType)) {
    and.push({ targetType: targetType as ReportTargetType });
  }

  const reporterType = searchParams.get("reporterType")?.trim();
  if (reporterType === "CANDIDATE" || reporterType === "EMPLOYER") {
    and.push({ reporter: { role: reporterType } });
  }

  // Free text spans the reason, the free-text note, the reporter, and the
  // name of whatever was reported — an admin searching "acme" should find
  // reports about Acme regardless of which side of the report it sat on.
  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { reason: { contains: q, mode: "insensitive" } },
        { details: { contains: q, mode: "insensitive" } },
        { reporter: { fullName: { contains: q, mode: "insensitive" } } },
        { reporter: { email: { contains: q, mode: "insensitive" } } },
        { targetEmployer: { companyName: { contains: q, mode: "insensitive" } } },
        { targetCandidate: { user: { fullName: { contains: q, mode: "insensitive" } } } },
        { targetJob: { title: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  if (from || to) and.push({ createdAt: { gte: from, lte: to } });

  return and.length > 0 ? { AND: and } : {};
}

function parseDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Human-readable name of whatever the report points at. */
export function reportTargetLabel(row: ReportListRow): string {
  switch (row.targetType) {
    case ReportTargetType.CANDIDATE:
      return row.targetCandidate?.user.fullName ?? "(deleted candidate)";
    case ReportTargetType.EMPLOYER:
      return row.targetEmployer?.companyName ?? "(deleted employer)";
    case ReportTargetType.JOB:
      return row.targetJob?.title ?? "(deleted job)";
    default:
      return "—";
  }
}

/**
 * Admin-panel deep link for the reported record. Null when the target has
 * since been deleted — the FKs are `onDelete: SetNull`, so a report
 * outlives its target by design.
 */
export function reportTargetHref(row: ReportListRow): string | null {
  switch (row.targetType) {
    case ReportTargetType.CANDIDATE:
      return row.targetCandidate ? `/dashboard/admin/candidates/${row.targetCandidate.userId}` : null;
    case ReportTargetType.EMPLOYER:
      return row.targetEmployer ? `/dashboard/admin/employers/${row.targetEmployer.userId}` : null;
    case ReportTargetType.JOB:
      return row.targetJob ? `/dashboard/admin/jobs/${row.targetJob.id}` : null;
    default:
      return null;
  }
}

/** The User id of the reported account, for suspend/ban. Null for jobs. */
export function reportTargetUserId(row: ReportListRow): string | null {
  switch (row.targetType) {
    case ReportTargetType.CANDIDATE:
      return row.targetCandidate?.userId ?? null;
    case ReportTargetType.EMPLOYER:
      return row.targetEmployer?.userId ?? null;
    default:
      return null;
  }
}
