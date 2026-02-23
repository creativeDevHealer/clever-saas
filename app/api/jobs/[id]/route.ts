import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { recalculateJobMatches } from "@/lib/match-service";
import { prisma } from "@/lib/prisma";
import { updateJobSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: Params) {
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  const { id } = await params;

  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: {
        applications: true,
        matches: true,
        employer: {
          include: {
            user: {
              select: { fullName: true },
            },
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (
      auth.user.role === UserRole.EMPLOYER &&
      auth.user.employer &&
      job.employerId !== auth.user.employer.id
    ) {
      return forbiddenResponse("Not allowed to access this job");
    }

    return NextResponse.json({ job });
  } catch (error) {
    console.error("GET /api/jobs/[id] failed", error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id } = await params;
  const parsed = await parseBody(request, updateJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const existing = await prisma.jobPosting.findUnique({
      where: { id },
      select: { id: true, employerId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existing.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to edit this job");
    }

    const updated = await prisma.jobPosting.update({
      where: { id },
      data: parsed.data,
    });

    await recalculateJobMatches(prisma, updated.id);

    return NextResponse.json({ job: updated });
  } catch (error) {
    console.error("PATCH /api/jobs/[id] failed", error);
    return serverErrorResponse();
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id } = await params;

  try {
    const existing = await prisma.jobPosting.findUnique({
      where: { id },
      select: { employerId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existing.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to delete this job");
    }

    await prisma.jobPosting.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/jobs/[id] failed", error);
    return serverErrorResponse();
  }
}
