/** CSV export of the employers list, honouring the list's filters (PRD §13). */

import { JobStatus, UserRole } from "@prisma/client";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { deriveAccountStatus } from "@/lib/admin";
import { buildEmployerWhere } from "@/lib/admin-list-queries";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { CSV_EXPORT_MAX_ROWS, csvResponse, toCsv, type CsvColumn } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Row = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "BANNED" | "DELETED";
  statusReason: string | null;
  createdAt: Date;
  lastActiveAt: Date | null;
  employer: {
    companyName: string | null;
    contactName: string | null;
    onboardingCompleted: boolean;
    billingEmail: string | null;
    _count: { postings: number };
  } | null;
  activeJobsCount: number;
};

const COLUMNS: CsvColumn<Row>[] = [
  { header: "Company", value: (r) => r.employer?.companyName },
  { header: "Contact", value: (r) => r.employer?.contactName ?? r.fullName },
  { header: "Email", value: (r) => r.email },
  { header: "Billing email", value: (r) => r.employer?.billingEmail },
  { header: "Phone", value: (r) => r.phone },
  {
    header: "Status",
    value: (r) => deriveAccountStatus(r.status, r.employer?.onboardingCompleted ?? false),
  },
  { header: "Status reason", value: (r) => r.statusReason },
  { header: "Jobs", value: (r) => r.employer?._count.postings ?? 0 },
  { header: "Active jobs", value: (r) => r.activeJobsCount },
  { header: "Registered", value: (r) => r.createdAt },
  { header: "Last active", value: (r) => r.lastActiveAt },
];

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/employers/export");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const rows = await prisma.user.findMany({
      where: buildEmployerWhere(searchParams),
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        statusReason: true,
        createdAt: true,
        lastActiveAt: true,
        employer: {
          select: {
            id: true,
            companyName: true,
            contactName: true,
            onboardingCompleted: true,
            billingEmail: true,
            _count: { select: { postings: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: CSV_EXPORT_MAX_ROWS,
    });

    // Same two-pass shape as the list route: Prisma can't select two
    // differently-filtered counts of the same relation in one query.
    const employerIds = rows
      .map((r) => r.employer?.id)
      .filter((id): id is string => Boolean(id));
    const liveCounts = employerIds.length
      ? await prisma.jobPosting.groupBy({
          by: ["employerId"],
          where: { employerId: { in: employerIds }, status: JobStatus.LIVE },
          _count: { _all: true },
        })
      : [];
    const liveByEmployer = new Map(liveCounts.map((c) => [c.employerId, c._count._all]));

    const withCounts: Row[] = rows.map((r) => ({
      ...r,
      activeJobsCount: r.employer ? (liveByEmployer.get(r.employer.id) ?? 0) : 0,
    }));

    return csvResponse("clever-employers", toCsv(withCounts, COLUMNS));
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
