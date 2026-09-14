/**
 * Admin employer detail + basic actions (admin panel PRD §2.3/§2.4).
 * Keyed by User id.
 *
 * GET   → company/contact/billing details, jobs with statuses, activity.
 * PATCH → edit basic details, set account status (ACTIVE/INACTIVE/
 *         SUSPENDED). Every mutation is written to AdminAuditLog.
 */

import { UserRole, UserStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { diffRecords, logAdminAction } from "@/lib/admin-audit";
import { deriveAccountStatus } from "@/lib/admin";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  invalidateSessionCache,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/employers/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        phone: true,
        fullName: true,
        role: true,
        status: true,
        statusReason: true,
        createdAt: true,
        lastActiveAt: true,
        employer: {
          select: {
            id: true,
            onboardingCompleted: true,
            companyName: true,
            website: true,
            industry: true,
            companySize: true,
            companyDescription: true,
            contactName: true,
            logoUrl: true,
            businessIdType: true,
            businessIdValue: true,
            billingEmail: true,
            billingAddress: true,
            companyRegistrationStatus: true,
            companyRegistrationSubmittedAt: true,
            subscription: {
              select: {
                active: true,
                planType: true,
                expiresAt: true,
                tokensRemaining: true,
              },
            },
            postings: {
              select: {
                id: true,
                title: true,
                status: true,
                jobRegion: true,
                adDuration: true,
                createdAt: true,
                publishedAt: true,
                expiresAt: true,
                _count: { select: { applications: true, invitations: true } },
              },
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    });

    if (!user || user.role !== UserRole.EMPLOYER) {
      return NextResponse.json({ error: "Employer not found" }, { status: 404 });
    }

    return NextResponse.json({
      employer: {
        ...user,
        accountStatus: deriveAccountStatus(
          user.status,
          user.employer?.onboardingCompleted ?? false,
        ),
      },
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

/**
 * Account status is deliberately absent here. Suspend/ban/restore goes
 * through POST /api/admin/users/[id]/moderation instead, because PRD §8.2
 * requires a reason for every blocking action and one endpoint is the only
 * way to guarantee no screen can skip it.
 */
const patchSchema = z
  .object({
    fullName: z.string().trim().min(1).max(200).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    companyName: z.string().trim().max(200).nullable().optional(),
    contactName: z.string().trim().max(200).nullable().optional(),
    website: z.string().trim().max(300).nullable().optional(),
    industry: z.string().trim().max(200).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "No changes provided" });

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/employers/[id]");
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
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        status: true,
        fullName: true,
        phone: true,
        authUserId: true,
        employer: { select: { id: true, companyName: true } },
      },
    });
    if (!user || user.role !== UserRole.EMPLOYER) {
      return NextResponse.json({ error: "Employer not found" }, { status: 404 });
    }
    if (user.status === UserStatus.DELETED) {
      return NextResponse.json({ error: "This account has been deleted." }, { status: 400 });
    }

    const hasEmployerFields =
      data.companyName !== undefined ||
      data.contactName !== undefined ||
      data.website !== undefined ||
      data.industry !== undefined;
    if (hasEmployerFields && !user.employer) {
      return NextResponse.json(
        { error: "Employer profile not created yet; company fields cannot be edited." },
        { status: 400 },
      );
    }

    await prisma.user.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(hasEmployerFields
          ? {
              employer: {
                update: {
                  ...(data.companyName !== undefined ? { companyName: data.companyName } : {}),
                  ...(data.contactName !== undefined ? { contactName: data.contactName } : {}),
                  ...(data.website !== undefined ? { website: data.website } : {}),
                  ...(data.industry !== undefined ? { industry: data.industry } : {}),
                },
              },
            }
          : {}),
      },
    });

    // fullName/phone are part of the cached SessionUser, so the edit needs
    // to bite without waiting out the 30s session cache.
    if (user.authUserId) invalidateSessionCache(user.authUserId);

    const label = user.employer?.companyName ?? user.fullName;
    const changes = diffRecords(
      {
        fullName: user.fullName,
        phone: user.phone,
        companyName: user.employer?.companyName ?? null,
      },
      data,
    );
    if (changes) {
      void logAdminAction({
        adminId: auth.user.id,
        action: "EMPLOYER_EDIT",
        targetType: "EMPLOYER",
        targetId: user.id,
        targetLabel: label,
        beforeValue: changes.before,
        afterValue: changes.after,
        metadata: { fields: Object.keys(data) },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
