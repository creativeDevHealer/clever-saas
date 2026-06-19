import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { appUrl } from "@/lib/mail";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { sendWhatsAppInvite } from "@/lib/whatsapp";

export const runtime = "nodejs";

const createInviteSchema = z.object({
  jobId: z.string().min(1),
  candidateId: z.string().min(1),
  note: z.string().max(1000).optional(),
});

/**
 * Employer invites a recommended candidate to apply to a specific job.
 * Per PRD: one invite per candidate-job pair, cannot be resent or cancelled.
 * A unique index on (employerId, candidateId, jobId) enforces that at the
 * DB level; duplicate requests 409.
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/invites");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) {
    return jsonError(context, 404, "Employer profile missing");
  }

  const parsed = await parseBody(request, createInviteSchema);
  if (!parsed.ok) return parsed.response;
  const { jobId, candidateId, note } = parsed.data;

  try {
    // Ownership + existence checks — employer can only invite candidates
    // to their own jobs.
    const [job, candidate, employer] = await Promise.all([
      prisma.jobPosting.findFirst({
        where: { id: jobId, employerId: auth.user.employer.id },
        select: { id: true, title: true },
      }),
      prisma.candidateProfile.findUnique({
        where: { id: candidateId },
        select: {
          id: true,
          userId: true,
          whatsappConsent: true,
          user: {
            select: { email: true, firstName: true, fullName: true, phone: true },
          },
        } as any,
      }) as Promise<
        | {
            id: string;
            userId: string;
            whatsappConsent: boolean;
            user: { email: string; firstName: string | null; fullName: string; phone: string | null };
          }
        | null
      >,
      prisma.employerProfile.findUnique({
        where: { id: auth.user.employer.id },
        select: { companyName: true, companyAnonymous: true },
      }),
    ]);
    if (!job) return jsonError(context, 404, "Job not found");
    if (!candidate) return jsonError(context, 404, "Candidate not found");

    // Create invite (unique constraint blocks re-invites).
    let invite;
    try {
      invite = await (prisma as any).invitation.create({
        data: {
          employerId: auth.user.employer.id,
          candidateId,
          jobId,
          note: note?.trim() || null,
          createdById: auth.user.id,
        },
        select: { id: true, createdAt: true },
      });
    } catch (err: any) {
      if (err?.code === "P2002") {
        return jsonError(context, 409, "Invite already sent");
      }
      throw err;
    }

    // Centralised fan-out: writes the in-app row + dispatches email
    // (respecting per-user prefs) using the invite template with the
    // employer's note. WhatsApp uses an approved Meta template — kept
    // on the dedicated `sendWhatsAppInvite` path below.
    const employerLabel = employer?.companyAnonymous
      ? "A company"
      : employer?.companyName?.trim() || "A company";
    await notify(candidate.userId, {
      type: "INVITE",
      title: "קיבלת הזמנה להגיש מועמדות",
      body: `הוזמנת להגיש מועמדות למשרה "${job.title}"`,
      jobId: job.id,
      data: {
        jobTitle: job.title,
        employerLabel,
        candidateFirstName: candidate.user.firstName ?? candidate.user.fullName ?? null,
        note: note?.trim() || null,
      },
    }).catch((err) => logApiError(context, err, { phase: "invite-notification" }));

    // WhatsApp outbound — only if the candidate explicitly consented
    // (PRD §4.2). No-ops silently if WHATSAPP_PROVIDER isn't configured.
    if (candidate.whatsappConsent) {
      // The invite template's {{1}} is the candidate name. It MUST be
      // non-empty — WhatsApp/Meta rejects template sends with an empty
      // parameter — so fall back from firstName to the first token of
      // fullName (which is always set at signup).
      const inviteFirstName =
        candidate.user.firstName?.trim() ||
        candidate.user.fullName?.trim().split(/\s+/)[0] ||
        null;
      void sendWhatsAppInvite({
        toPhone: candidate.user.phone,
        candidateFirstName: inviteFirstName,
        jobTitle: job.title,
        employerName: employerLabel,
        jobUrl: appUrl("/dashboard/candidate/jobs"),
      })
        .then((result) => {
          // Surface soft-fails (e.g. a Gupshup/Meta template rejection) in
          // the logs — sendWhatsAppInvite returns rather than throws.
          if (!result.sent) {
            logApiError(
              context,
              new Error(`invite WhatsApp not sent: ${result.reason ?? "unknown"}`),
              { phase: "invite-whatsapp", reason: result.reason, status: result.status },
            );
          }
        })
        .catch((err) => logApiError(context, err, { phase: "invite-whatsapp" }));
    }

    return NextResponse.json({ invite });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

/**
 * List existing invites for a given job (so the employer UI knows which
 * recommended candidates have already been invited and disables the button).
 */
export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/invites");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) return jsonError(context, 404, "Employer profile missing");

  const url = new URL(request.url);
  const jobId = url.searchParams.get("jobId");
  if (!jobId) return jsonError(context, 400, "jobId is required");

  try {
    const job = await prisma.jobPosting.findFirst({
      where: { id: jobId, employerId: auth.user.employer.id },
      select: { id: true },
    });
    if (!job) return jsonError(context, 404, "Job not found");

    const invites = await (prisma as any).invitation.findMany({
      where: { employerId: auth.user.employer.id, jobId },
      select: { id: true, candidateId: true, createdAt: true },
    });
    return NextResponse.json({ invites });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
