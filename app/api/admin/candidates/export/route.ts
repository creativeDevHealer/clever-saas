/** CSV export of the candidates list, honouring the list's filters (PRD §13). */

import { UserRole } from "@prisma/client";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { deriveAccountStatus } from "@/lib/admin";
import { buildCandidateWhere } from "@/lib/admin-list-queries";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { CSV_EXPORT_MAX_ROWS, csvResponse, toCsv, type CsvColumn } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { computeCandidateProfileScore } from "@/lib/profile-score";

export const runtime = "nodejs";

const SELECT = {
  fullName: true,
  email: true,
  phone: true,
  status: true,
  statusReason: true,
  createdAt: true,
  lastActiveAt: true,
  candidate: {
    select: {
      onboardingCompleted: true,
      profilePictureUrl: true,
      jobRegion: true,
      agentType: true,
      employmentScope: true,
      employmentType: true,
      leadTypes: true,
      languages: true,
      baseSalaryExpectation: true,
      totalSalaryExpectation: true,
      introVideoUrl: true,
      assessmentStatus: true,
      assessmentCompletedAt: true,
      databaseOptIn: true,
      residenceCity: true,
      _count: { select: { employmentHistory: true } },
    },
  },
} as const;

type Row = Awaited<ReturnType<typeof fetchRows>>[number];

function fetchRows(where: ReturnType<typeof buildCandidateWhere>) {
  return prisma.user.findMany({
    where,
    select: SELECT,
    orderBy: { createdAt: "desc" },
    take: CSV_EXPORT_MAX_ROWS,
  });
}

const COLUMNS: CsvColumn<Row>[] = [
  { header: "Name", value: (r) => r.fullName },
  { header: "Email", value: (r) => r.email },
  { header: "Phone", value: (r) => r.phone },
  { header: "City", value: (r) => r.candidate?.residenceCity },
  { header: "Region", value: (r) => r.candidate?.jobRegion },
  {
    header: "Status",
    value: (r) => deriveAccountStatus(r.status, r.candidate?.onboardingCompleted ?? false),
  },
  { header: "Status reason", value: (r) => r.statusReason },
  {
    header: "Profile complete",
    value: (r) => r.candidate?.onboardingCompleted ?? false,
  },
  {
    header: "Profile progress",
    value: (r) =>
      r.candidate
        ? computeCandidateProfileScore({
            ...r.candidate,
            historyCount: r.candidate._count.employmentHistory,
          })
        : 0,
  },
  { header: "Assessment", value: (r) => r.candidate?.assessmentStatus ?? "NOT_STARTED" },
  { header: "Assessment completed", value: (r) => r.candidate?.assessmentCompletedAt },
  { header: "Video uploaded", value: (r) => Boolean(r.candidate?.introVideoUrl) },
  { header: "Database opt-in", value: (r) => r.candidate?.databaseOptIn ?? true },
  { header: "Registered", value: (r) => r.createdAt },
  { header: "Last active", value: (r) => r.lastActiveAt },
];

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/candidates/export");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const rows = await fetchRows(buildCandidateWhere(searchParams));
    return csvResponse("clever-candidates", toCsv(rows, COLUMNS));
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
