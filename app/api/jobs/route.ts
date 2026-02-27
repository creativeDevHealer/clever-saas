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
import { getMatchThreshold } from "@/lib/matching";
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
      const agentType = searchParams.get("agentType")?.trim() ?? "";
      const employmentType = searchParams.get("employmentType")?.trim() ?? "";
      const geographicFocus = searchParams.get("geographicFocus")?.trim() ?? "";
      const languages = searchParams.get("languages")?.trim() ?? "";
      const employmentExtent = searchParams.get("employmentExtent")?.trim() ?? "";
      const leadTypes = searchParams.get("leadTypes")?.trim() ?? "";
      const experienceBracket = searchParams.get("experienceBracket")?.trim() ?? "";
      const customerTypes = searchParams.get("customerTypes")?.trim() ?? "";
      const region = searchParams.get("region")?.trim() ?? "";
      const city = searchParams.get("city")?.trim() ?? "";
      const minSalary = Number(searchParams.get("minSalary") ?? "");
      const maxSalary = Number(searchParams.get("maxSalary") ?? "");

      const jobs = await prisma.jobPosting.findMany({
        where: {
          status: JobStatus.LIVE,
          AND: [
            q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { description: { contains: q, mode: "insensitive" } },
                    { region: { contains: q, mode: "insensitive" } },
                    { city: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {},
            agentType
              ? { agentType: { contains: agentType, mode: "insensitive" } }
              : {},
            employmentType
              ? { employmentType: { contains: employmentType, mode: "insensitive" } }
              : {},
            geographicFocus
              ? { geographicFocus: { contains: geographicFocus, mode: "insensitive" } }
              : {},
            languages
              ? { languages: { contains: languages, mode: "insensitive" } }
              : {},
            employmentExtent
              ? { employmentExtent: { contains: employmentExtent, mode: "insensitive" } }
              : {},
            leadTypes
              ? { leadTypes: { contains: leadTypes, mode: "insensitive" } }
              : {},
            experienceBracket
              ? { experienceBracket: { contains: experienceBracket, mode: "insensitive" } }
              : {},
            customerTypes
              ? { customerTypes: { contains: customerTypes, mode: "insensitive" } }
              : {},
            region
              ? { region: { contains: region, mode: "insensitive" } }
              : {},
            city
              ? { city: { contains: city, mode: "insensitive" } }
              : {},
            Number.isFinite(minSalary) && minSalary > 0
              ? {
                  OR: [
                    { baseSalary: { gte: Math.round(minSalary) } },
                    { totalSalary: { gte: Math.round(minSalary) } },
                  ],
                }
              : {},
            Number.isFinite(maxSalary) && maxSalary > 0
              ? {
                  OR: [
                    { baseSalary: { lte: Math.round(maxSalary) } },
                    { totalSalary: { lte: Math.round(maxSalary) } },
                  ],
                }
              : {},
          ],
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

      const threshold = getMatchThreshold();
      const mapped = jobs
        .map((job) => ({
          id: job.id,
          title: job.title,
          description: job.description,
          anonymous: job.anonymous,
          region: job.region,
          city: job.city,
          agentType: job.agentType,
          availability: job.availability,
          employmentType: job.employmentType,
          employmentExtent: job.employmentExtent,
          baseSalary: job.baseSalary,
          totalSalary: job.totalSalary,
          employerId: job.employerId,
          employerName:
            job.anonymous === true || job.employer.companyAnonymous === true
              ? "Anonymous employer"
              : job.employer.companyName ?? job.employer.user.fullName,
          scorePercent: job.matches[0]?.scorePercent ?? 0,
          publishedAt: job.publishedAt,
          expiresAt: job.expiresAt,
          applied: Boolean(job.applications[0]),
        }))
        .filter((job) => job.scorePercent >= threshold)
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
      leadTypes: normalizeNullableString(parsed.data.leadTypes),
      employmentExtent: normalizeNullableString(parsed.data.employmentExtent),
      geographicFocus: normalizeNullableString(parsed.data.geographicFocus),
      languages: normalizeNullableString(parsed.data.languages),
      experienceBracket: normalizeNullableString(parsed.data.experienceBracket),
      customerTypes: normalizeNullableString(parsed.data.customerTypes),
      baseSalary: parsed.data.baseSalary ?? null,
      totalSalary: parsed.data.totalSalary ?? null,
      employmentType: normalizeNullableString(parsed.data.employmentType),
      region: normalizeNullableString(parsed.data.region),
      city: normalizeNullableString(parsed.data.city),
      availability: normalizeNullableString(parsed.data.availability),
      positionScope: normalizeNullableString(parsed.data.positionScope),
      interactionType: normalizeNullableString(parsed.data.interactionType),
    };

    const mandatoryCriteriaCount = countMandatoryCriteria(criteriaData);

    const created = await prisma.jobPosting.create({
      data: {
        employerId: auth.user.employer.id,
        title: parsed.data.title.trim(),
        description: normalizeNullableString(parsed.data.description),
        anonymous: parsed.data.anonymous ?? false,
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
