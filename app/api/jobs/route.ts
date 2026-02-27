import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  createApiRequestContext,
  jsonError,
  logApiError,
} from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  countMandatoryCriteria,
  normalizeNullableString,
  validateMandatoryCriteria,
} from "@/lib/job-posting";
import { recalculateCandidateMatches } from "@/lib/match-service";
import { prisma } from "@/lib/prisma";
import { createJobSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/jobs");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    if (auth.user.role === UserRole.CANDIDATE) {
      if (!auth.user.candidate) {
        return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
      }

      await recalculateCandidateMatches(prisma, auth.user.candidate.id);

      const q = searchParams.get("q")?.toLowerCase().trim() ?? "";

      const jobs = await prisma.jobPosting.findMany({
        where: {
          status: JobStatus.LIVE,
          OR: q
            ? [
                { title: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
                { region: { contains: q, mode: "insensitive" } },
              ]
            : undefined,
        },
        include: {
          matches: {
            where: { candidateId: auth.user.candidate.id },
            take: 1,
          },
          applications: {
            where: { candidateId: auth.user.candidate.id },
            take: 1,
          },
          employer: {
            include: {
              user: {
                select: { fullName: true },
              },
            },
          },
        },
      });

      const mapped = jobs
        .map((job) => ({
          id: job.id,
          title: job.title,
          description: job.description,
          region: job.region,
          city: job.city,
          employerId: job.employerId,
          employerName:
            job.employer.companyAnonymous === true
              ? "Anonymous employer"
              : job.employer.companyName ?? job.employer.user.fullName,
          scorePercent: job.matches[0]?.scorePercent ?? 0,
          publishedAt: job.publishedAt,
          expiresAt: job.expiresAt,
          applied: Boolean(job.applications[0]),
        }))
        .sort((a, b) => b.scorePercent - a.scorePercent);

      return NextResponse.json({ jobs: mapped });
    }

    if (auth.user.role === UserRole.EMPLOYER) {
      if (!auth.user.employer) {
        return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
      }

      const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
      const status = searchParams.get("status") as JobStatus | null;
      const agentType = searchParams.get("agentType") ?? "";

      const jobs = await prisma.jobPosting.findMany({
        where: {
          employerId: auth.user.employer.id,
          status: status ?? undefined,
          agentType: agentType || undefined,
          OR: q
            ? [
                { title: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
                { region: { contains: q, mode: "insensitive" } },
              ]
            : undefined,
        },
        include: {
          applications: true,
          matches: true,
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        jobs: jobs.map((job) => {
          const criteria = validateMandatoryCriteria(job);
          return {
            ...job,
            applicantsCount: job.applications.length,
            averageMatch: job.matches.length
              ? Math.round(
                  job.matches.reduce((acc, item) => acc + item.scorePercent, 0) /
                    job.matches.length,
                )
              : 0,
            mandatoryCriteriaCount: criteria.missing.length === 0 ? 10 : 10 - criteria.missing.length,
            missingMandatoryCriteria: criteria.missing,
          };
        }),
      });
    }

    return NextResponse.json({ jobs: [] });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/jobs");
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

  const parsed = await parseBody(request, createJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    if (
      parsed.data.baseSalary != null &&
      parsed.data.totalSalary != null &&
      parsed.data.totalSalary < parsed.data.baseSalary
    ) {
      return jsonError(context, 400, "Total salary must be greater than or equal to base salary.");
    }

    const criteriaData = {
      agentType: normalizeNullableString(parsed.data.agentType),
      availability: normalizeNullableString(parsed.data.availability),
      leadTypes: normalizeNullableString(parsed.data.leadTypes),
      baseSalary: parsed.data.baseSalary ?? null,
      totalSalary: parsed.data.totalSalary ?? null,
      region: normalizeNullableString(parsed.data.region),
      city: normalizeNullableString(parsed.data.city),
      positionScope: normalizeNullableString(parsed.data.positionScope),
      employmentType: normalizeNullableString(parsed.data.employmentType),
      interactionType: normalizeNullableString(parsed.data.interactionType),
    };

    const mandatoryCriteriaCount = countMandatoryCriteria(criteriaData);

    const created = await prisma.jobPosting.create({
      data: {
        employerId: auth.user.employer.id,
        title: parsed.data.title.trim(),
        description: normalizeNullableString(parsed.data.description),
        optionalFieldsJson: normalizeNullableString(parsed.data.optionalFieldsJson),
        ...criteriaData,
        mandatoryCriteriaCount,
        status: mandatoryCriteriaCount >= 10 ? JobStatus.PENDING_PAYMENT : JobStatus.DRAFT,
      },
    });

    return NextResponse.json(
      {
        job: created,
        missingMandatoryCriteria: validateMandatoryCriteria(criteriaData).missing,
      },
      { status: 201 },
    );
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
