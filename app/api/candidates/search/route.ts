import { SubscriptionType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { candidateSearchQuerySchema } from "@/lib/validators";

export const runtime = "nodejs";

function getPublicCandidateName(fullName: string, hideIdentity: boolean) {
  if (!hideIdentity) {
    return fullName;
  }
  const firstName = fullName.trim().split(/\s+/)[0];
  return firstName || "Anonymous";
}

export async function GET(request: Request) {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const employer = auth.user.employer;
  const subscription = employer?.subscription;

  if (!employer || !subscription || !subscription.active || subscription.planType !== SubscriptionType.PREMIUM) {
    return NextResponse.json(
      { error: "Premium subscription required for manual candidate search" },
      { status: 402 },
    );
  }

  const { searchParams } = new URL(request.url);

  const parsed = candidateSearchQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    agentType: searchParams.get("agentType") ?? undefined,
    availability: searchParams.get("availability") ?? undefined,
    minSalary: searchParams.get("minSalary") ?? undefined,
    maxSalary: searchParams.get("maxSalary") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid search filters", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { q, agentType, availability, minSalary, maxSalary } = parsed.data;

  const candidates = await prisma.candidateProfile.findMany({
    where: {
      onboardingCompleted: true,
      agentType: agentType || undefined,
      availability: availability || undefined,
      baseSalaryExpectation:
        minSalary || maxSalary
          ? {
              gte: minSalary ?? undefined,
              lte: maxSalary ?? undefined,
            }
          : undefined,
      OR: q
        ? [
            { user: { fullName: { contains: q, mode: "insensitive" } } },
            { about: { contains: q, mode: "insensitive" } },
            { region: { contains: q, mode: "insensitive" } },
          ]
        : undefined,
    },
    include: {
      user: {
        select: { id: true, fullName: true, email: true },
      },
      assessment: {
        select: {
          confidenceScore: true,
          objectionHandlingScore: true,
          proactivityScore: true,
          resilienceScore: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({
    candidates: candidates.map((candidate) => ({
      id: candidate.id,
      userId: candidate.user.id,
      fullName: getPublicCandidateName(
        candidate.user.fullName,
        candidate.hideCurrentEmployer,
      ),
      email: candidate.hideCurrentEmployer ? null : candidate.user.email,
      agentType: candidate.agentType,
      availability: candidate.availability,
      baseSalaryExpectation: candidate.baseSalaryExpectation,
      totalSalaryExpectation: candidate.totalSalaryExpectation,
      region: candidate.region,
      city: candidate.city,
      about: candidate.about,
      assessment: candidate.assessment,
    })),
  });
}
