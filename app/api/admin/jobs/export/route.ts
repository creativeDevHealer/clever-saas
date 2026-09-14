/** CSV export of the jobs list, honouring the list's filters (PRD §13). */

import { UserRole } from "@prisma/client";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { buildJobWhere } from "@/lib/admin-list-queries";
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
  title: string;
  status: string;
  adDuration: number | null;
  jobRegion: string | null;
  viewsCount: number;
  createdAt: Date;
  publishedAt: Date | null;
  expiresAt: Date | null;
  employer: { companyName: string | null };
  _count: { applications: number; invitations: number; matches: number };
};

const COLUMNS: CsvColumn<Row>[] = [
  { header: "Title", value: (r) => r.title },
  { header: "Company", value: (r) => r.employer.companyName },
  { header: "Status", value: (r) => r.status },
  { header: "Duration (weeks)", value: (r) => r.adDuration },
  { header: "Region", value: (r) => r.jobRegion },
  { header: "Views", value: (r) => r.viewsCount },
  { header: "Matches", value: (r) => r._count.matches },
  { header: "Applications", value: (r) => r._count.applications },
  { header: "Invites", value: (r) => r._count.invitations },
  { header: "Created", value: (r) => r.createdAt },
  { header: "Published", value: (r) => r.publishedAt },
  { header: "Expires", value: (r) => r.expiresAt },
];

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/jobs/export");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const rows = await prisma.jobPosting.findMany({
      where: buildJobWhere(searchParams),
      select: {
        id: true,
        title: true,
        status: true,
        adDuration: true,
        jobRegion: true,
        viewsCount: true,
        createdAt: true,
        publishedAt: true,
        expiresAt: true,
        employer: { select: { companyName: true } },
        _count: { select: { applications: true, invitations: true, matches: true } },
      },
      orderBy: { createdAt: "desc" },
      take: CSV_EXPORT_MAX_ROWS,
    });

    return csvResponse("clever-jobs", toCsv(rows, COLUMNS));
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
