/**
 * Admin job detail + basic actions (admin panel PRD §4.3/§4.4).
 *
 * GET   → full job details, employer, salary (incl. hide flags),
 *         applications and invited candidates.
 * PATCH → edit any job detail field, change status (per PRD: status changes
 *         instead of hard delete). Setting LIVE stamps publishedAt and a
 *         sane expiresAt if missing/past, then runs the same match +
 *         notification fan-out as an employer publish, so an admin-published
 *         job actually reaches candidates. It still skips the *payment* half
 *         of the employer pipeline: no post credit is consumed, because an
 *         admin publish is a back-office action rather than a purchase.
 * Every mutation is written to AdminAuditLog.
 */

import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { logAdminAction } from "@/lib/admin-audit";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { fanOutJobPublication } from "@/lib/job-publish-fanout";
import { prisma } from "@/lib/prisma";
import { updateJobSchema } from "@/lib/validators";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/jobs/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;

  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: {
        employer: {
          select: {
            id: true,
            companyName: true,
            contactName: true,
            user: { select: { id: true, email: true, phone: true, fullName: true } },
          },
        },
        applications: {
          select: {
            id: true,
            stage: true,
            createdAt: true,
            candidate: {
              select: { id: true, user: { select: { id: true, fullName: true, email: true } } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        invitations: {
          select: {
            id: true,
            createdAt: true,
            candidate: {
              select: { id: true, user: { select: { id: true, fullName: true } } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        _count: { select: { matches: true } },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    return NextResponse.json({ job });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

// Admin may edit any job-detail field. Reuse the canonical employer-side
// update schema (every field optional) so admin edits stay in lockstep with
// the employer create/edit contract.
const patchSchema = updateJobSchema.refine(
  (data) => Object.keys(data).length > 0,
  { message: "No changes provided" },
);

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/jobs/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const existing = await prisma.jobPosting.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        status: true,
        adDuration: true,
        publishedAt: true,
        expiresAt: true,
        employer: { select: { postingDurationWeeks: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const goingLive = data.status === JobStatus.LIVE && existing.status !== JobStatus.LIVE;
    const now = new Date();
    const durationWeeks = existing.adDuration ?? existing.employer.postingDurationWeeks ?? 2;
    const keepExpiry = existing.expiresAt && existing.expiresAt > now;

    await prisma.jobPosting.update({
      where: { id },
      data: {
        // `data` only contains the keys the client actually sent, so this
        // writes exactly the provided fields (title, description, matching
        // criteria, salary, status, …) and nothing else.
        ...data,
        ...(goingLive
          ? {
              publishedAt: existing.publishedAt ?? now,
              expiresAt: keepExpiry
                ? existing.expiresAt
                : new Date(now.getTime() + durationWeeks * WEEK_MS),
            }
          : {}),
      },
    });

    // A job that just went live has to enter the matching pipeline, or it
    // would sit LIVE while being invisible to every candidate. Same helper the
    // employer publish route uses, so both routes behave identically.
    if (goingLive) {
      try {
        await fanOutJobPublication(existing.id);
      } catch (err) {
        // The status change is already committed and is the thing the admin
        // asked for; a failed fan-out is logged, not surfaced as a failure.
        logApiError(context, err, { phase: "admin-publish-fanout" });
      }
    }

    if (data.status !== undefined && data.status !== existing.status) {
      void logAdminAction({
        adminId: auth.user.id,
        action: "JOB_STATUS_CHANGE",
        targetType: "JOB",
        targetId: existing.id,
        targetLabel: existing.title,
        metadata: { from: existing.status, to: data.status },
      });
    }
    const editedFields = Object.keys(data).filter((key) => key !== "status");
    if (editedFields.length > 0) {
      void logAdminAction({
        adminId: auth.user.id,
        action: "JOB_EDIT",
        targetType: "JOB",
        targetId: existing.id,
        targetLabel: existing.title,
        metadata: { fields: editedFields },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
