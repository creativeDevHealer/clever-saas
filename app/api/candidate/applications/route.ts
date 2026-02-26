import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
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

  const applications = await prisma.application.findMany({
    where: {
      candidateId: auth.user.candidate.id,
    },
    include: {
      job: {
        include: {
          employer: {
            include: {
              user: {
                select: {
                  fullName: true,
                },
              },
            },
          },
          matches: {
            where: {
              candidateId: auth.user.candidate.id,
            },
            take: 1,
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({
    applications: applications.map((application) => ({
      id: application.id,
      note: application.note,
      stage: application.stage,
      updatedAt: application.updatedAt,
      createdAt: application.createdAt,
      fitPercent: application.job.matches[0]?.scorePercent ?? 0,
      job: {
        id: application.job.id,
        title: application.job.title,
        status: application.job.status,
        publishedAt: application.job.publishedAt,
      },
      employer: {
        id: application.job.employer.id,
        name:
          application.job.employer.companyAnonymous === true
            ? "Anonymous employer"
            : application.job.employer.companyName ??
              application.job.employer.user.fullName,
      },
    })),
  });
}
