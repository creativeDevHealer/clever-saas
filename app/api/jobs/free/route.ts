import { NextResponse } from "next/server";

import { visibleEmployerJobWhere } from "@/lib/account-visibility";
import { serverErrorResponse } from "@/lib/api";
import {
  createApiRequestContext,
  logApiError,
} from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/jobs/free");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    if (auth.user.role !== "CANDIDATE") {
      return NextResponse.json({ jobs: [] });
    }

    if (!auth.user.candidate) {
      return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
    }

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
        status: "LIVE",
        // Hide jobs past their ad window even if not yet flipped to
        // EXPIRED in the DB (reconcile runs employer-side only).
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        // Suspended / banned / deleted employers' jobs stay hidden.
        ...visibleEmployerJobWhere,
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
      orderBy: { publishedAt: "desc" },
      take: 200,
    });

    const rejectedForCandidate = await prisma.employerCandidateJobRejection.findMany({
      where: { candidateId: auth.user.candidate.id },
      select: { jobId: true },
    });
    const rejectedJobIdSet = new Set(
      rejectedForCandidate.map((r: { jobId: string }) => r.jobId),
    );

    type CandidateFreeJobItem = (typeof jobs)[number];
    const mapped = jobs
      .filter((job: CandidateFreeJobItem) => !rejectedJobIdSet.has(job.id))
      .map((job: CandidateFreeJobItem) => {
        const anonymousEmployer =
          job.adVisibility === "Anonymous" || job.employer.companyAnonymous === true;
        // Respect the employer's hide-salary toggles (same as /api/jobs).
        const jobAny = job as typeof job & {
          hideBaseSalary?: boolean | null;
          hideAverageTotalCompensation?: boolean | null;
        };
        return {
          id: job.id,
          title: job.title,
          iconUrl: anonymousEmployer ? null : (job.employer?.logoUrl ?? null),
          description: job.description,
          adVisibility: job.adVisibility,
          jobRegion: job.jobRegion,
          workLocation: job.workLocation,
          salesInteractionFormat: job.salesInteractionFormat,
          employmentType: job.employmentType,
          employmentScope: job.employmentScope,
          baseSalary: jobAny.hideBaseSalary ? null : job.baseSalary,
          averageTotalCompensation: jobAny.hideAverageTotalCompensation
            ? null
            : job.averageTotalCompensation,
          languagesRequired: job.languagesRequired,
          employerId: job.employerId,
          employerName: anonymousEmployer
            ? ""
            : job.employer.companyName ?? job.employer.user.fullName,
          anonymousEmployer,
          scorePercent: job.matches[0]?.scorePercent ?? 0,
          publishedAt: job.publishedAt,
          expiresAt: job.expiresAt,
          adDuration: (job as { adDuration?: number | null }).adDuration ?? null,
          applied: Boolean(job.applications[0]),
        };
      });

    return NextResponse.json({ jobs: mapped });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

