import { NotificationType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { appUrl, buildInviteEmail, sendMail } from "@/lib/mail";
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

    // In-app notification (always).
    await prisma.notification
      .create({
        data: {
          userId: candidate.userId,
          type: NotificationType.INVITE,
          title: "קיבלת הזמנה להגיש מועמדות",
          body: `הוזמנת להגיש מועמדות למשרה "${job.title}"`,
          jobId: job.id,
        } as any,
      })
      .catch((err) => logApiError(context, err, { phase: "invite-notification" }));

    // Transactional email via MailerSend. No-ops silently if
    // MAILERSEND_API_KEY isn't set, so this can't break the invite flow.
    // WhatsApp outbound is still TODO (pending Business-template
    // registration).
    const employerName = employer?.companyAnonymous
      ? "A company"
      : employer?.companyName?.trim() || "A company";
    const email = buildInviteEmail({
      candidateName: candidate.user.firstName ?? candidate.user.fullName ?? null,
      jobTitle: job.title,
      employerName,
      note: note?.trim() || null,
      applyUrl: appUrl("/dashboard/candidate/jobs"),
    });
    void sendMail({
      to: { email: candidate.user.email, name: candidate.user.fullName ?? null },
      subject: email.subject,
      html: email.html,
      text: email.text,
    }).catch((err) => logApiError(context, err, { phase: "invite-mail" }));

    // WhatsApp outbound — only if the candidate explicitly consented
    // (PRD §4.2). No-ops silently if WHATSAPP_PROVIDER isn't configured.
    if (candidate.whatsappConsent) {
      void sendWhatsAppInvite({
        toPhone: candidate.user.phone,
        candidateFirstName: candidate.user.firstName ?? null,
        jobTitle: job.title,
        employerName,
        jobUrl: appUrl("/dashboard/candidate/jobs"),
      }).catch((err) => logApiError(context, err, { phase: "invite-whatsapp" }));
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
