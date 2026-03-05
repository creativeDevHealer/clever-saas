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
      const salesInteractionFormat = searchParams.get("salesInteractionFormat")?.trim() ?? "";
      const employmentType = searchParams.get("employmentType")?.trim() ?? "";
      const jobRegion = searchParams.get("jobRegion")?.trim() ?? "";
      const languagesRequired = searchParams.get("languagesRequired")?.trim() ?? "";
      const employmentScope = searchParams.get("employmentScope")?.trim() ?? "";
      const leadOrigin = searchParams.get("leadOrigin")?.trim() ?? "";
      const requiredExperience = searchParams.get("requiredExperience")?.trim() ?? "";
      const customerTypes = searchParams.get("customerTypes")?.trim() ?? "";
      const workLocation = searchParams.get("workLocation")?.trim() ?? "";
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
                  { jobRegion: { contains: q, mode: "insensitive" } },
                  { workLocation: { contains: q, mode: "insensitive" } },
                ],
              }
              : {},
            salesInteractionFormat
              ? { salesInteractionFormat: { contains: salesInteractionFormat, mode: "insensitive" } }
              : {},
            employmentType
              ? { employmentType: { contains: employmentType, mode: "insensitive" } }
              : {},
            jobRegion
              ? { jobRegion: { contains: jobRegion, mode: "insensitive" } }
              : {},
            languagesRequired
              ? { languagesRequired: { contains: languagesRequired, mode: "insensitive" } }
              : {},
            employmentScope
              ? { employmentScope: { contains: employmentScope, mode: "insensitive" } }
              : {},
            leadOrigin
              ? { leadOrigin: { contains: leadOrigin, mode: "insensitive" } }
              : {},
            requiredExperience
              ? { requiredExperience: { contains: requiredExperience, mode: "insensitive" } }
              : {},
            customerTypes
              ? { customerTypes: { contains: customerTypes, mode: "insensitive" } }
              : {},
            workLocation
              ? { workLocation: { contains: workLocation, mode: "insensitive" } }
              : {},
            Number.isFinite(minSalary) && minSalary > 0
              ? {
                OR: [
                  { baseSalary: { gte: Math.round(minSalary) } },
                  { averageTotalCompensation: { gte: Math.round(minSalary) } },
                ],
              }
              : {},
            Number.isFinite(maxSalary) && maxSalary > 0
              ? {
                OR: [
                  { baseSalary: { lte: Math.round(maxSalary) } },
                  { averageTotalCompensation: { lte: Math.round(maxSalary) } },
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
          adVisibility: job.adVisibility,
          jobRegion: job.jobRegion,
          workLocation: job.workLocation,
          salesInteractionFormat: job.salesInteractionFormat,
          employmentType: job.employmentType,
          employmentScope: job.employmentScope,
          baseSalary: job.baseSalary,
          averageTotalCompensation: job.averageTotalCompensation,
          employerId: job.employerId,
          employerName:
            job.adVisibility === "Anonymous" || job.employer.companyAnonymous === true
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
      const salesInteractionFormat = searchParams.get("salesInteractionFormat") ?? "";

      const jobs = await prisma.jobPosting.findMany({
        where: {
          employerId: auth.user.employer.id,
          status: status ?? undefined,
          salesInteractionFormat: salesInteractionFormat || undefined,
          OR: q
            ? [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { jobRegion: { contains: q, mode: "insensitive" } },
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
      parsed.data.averageTotalCompensation != null &&
      parsed.data.averageTotalCompensation < parsed.data.baseSalary
    ) {
      return jsonError(context, 400, "Average total compensation must be greater than or equal to base salary.");
    }

    const criteriaData = {
      requiredExperience: normalizeNullableString(parsed.data.requiredExperience),
      jobRegion: normalizeNullableString(parsed.data.jobRegion),
      salesInteractionFormat: normalizeNullableString(parsed.data.salesInteractionFormat),
      employmentScope: normalizeNullableString(parsed.data.employmentScope),
      languagesRequired: normalizeNullableString(parsed.data.languagesRequired),
      employmentType: normalizeNullableString(parsed.data.employmentType),
      customerTypes: normalizeNullableString(parsed.data.customerTypes),
      leadOrigin: normalizeNullableString(parsed.data.leadOrigin),
      baseSalary: parsed.data.baseSalary ?? null,
      averageTotalCompensation: parsed.data.averageTotalCompensation ?? null,
      workLocation: normalizeNullableString(parsed.data.workLocation),
    };

    const mandatoryCriteriaCount = countMandatoryCriteria(criteriaData);

    const created = await prisma.jobPosting.create({
      data: {
        employerId: auth.user.employer.id,
        title: parsed.data.title.trim(),
        description: normalizeNullableString(parsed.data.description),
        adVisibility: parsed.data.adVisibility ?? "Public",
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
