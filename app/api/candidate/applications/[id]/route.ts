import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { recordCandidateApplied } from "@/lib/apply-reminders";
import { prisma } from "@/lib/prisma";
import { updateApplicationSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/candidate/applications/[id]");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  const { id } = await params;

  try {
    const application = await prisma.application.findFirst({
      where: {
        id,
        candidateId: auth.user.candidate.id,
      },
      select: {
        id: true,
        note: true,
        updatedAt: true,
        createdAt: true,
      },
    });

    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    return NextResponse.json({ application });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/candidate/applications/[id]");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  const { id } = await params;
  const parsed = await parseBody(request, updateApplicationSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const updated = await prisma.application.updateMany({
      where: {
        id,
        candidateId: auth.user.candidate.id,
      },
      data: {
        bookmarked: parsed.data.bookmarked ?? undefined,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, bookmarked: parsed.data.bookmarked ?? null });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/candidate/applications/[id]");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  const { id } = await params;

  try {
    // Make sure the durable "applied once" marker exists before the
    // Application row disappears, so apply-reminders keep excluding this
    // candidate for this job after the withdraw.
    const existing = await prisma.application.findFirst({
      where: { id, candidateId: auth.user.candidate.id },
      select: { jobId: true },
    });
    if (existing) {
      await recordCandidateApplied(prisma, auth.user.candidate.id, existing.jobId);
    }

    const deleted = await prisma.application.deleteMany({
      where: {
        id,
        candidateId: auth.user.candidate.id,
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
