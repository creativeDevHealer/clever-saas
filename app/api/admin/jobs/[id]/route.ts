/**
 * Admin job detail + basic actions (admin panel PRD §4.3/§4.4).
 *
 * GET   → full job details, employer, salary (incl. hide flags),
 *         applications and invited candidates.
 * PATCH → edit title/description, change status (per PRD: status changes
 *         instead of hard delete). Setting LIVE stamps publishedAt and a
 *         sane expiresAt if missing/past. Note: an admin status flip is a
 *         plain lifecycle change — it intentionally skips the employer
 *         publish pipeline (payment, match generation, notifications).
 * Every mutation is written to AdminAuditLog.
 */

import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { logAdminAction } from "@/lib/admin-audit";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/jobs/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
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

const patchSchema = z
  .object({
    status: z
      .enum([JobStatus.DRAFT, JobStatus.LIVE, JobStatus.CLOSED, JobStatus.EXPIRED])
      .optional(),
    title: z.string().trim().min(1).max(300).optional(),
    description: z.string().trim().max(20000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "No changes provided" });

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/jobs/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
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
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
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
