import { JobStatus, NotificationType } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, jsonError, logApiError, logApiInfo } from "@/lib/api-logger";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function isCronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return false;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader === `Bearer ${secret}`) {
    return true;
  }

  const { searchParams } = new URL(request.url);
  return searchParams.get("secret") === secret;
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/cron/lifecycle");
  if (!isCronAuthorized(request)) {
    return jsonError(context, 401, "Unauthorized cron request.");
  }

  try {
    const now = new Date();

    const [jobsToExpire, subscriptionsToExpire] = await Promise.all([
      prisma.jobPosting.findMany({
        where: {
          status: JobStatus.LIVE,
          expiresAt: { lte: now },
        },
        select: {
          id: true,
          title: true,
          employer: { select: { userId: true } },
          applications: {
            select: { candidateUserId: true },
            distinct: ["candidateUserId"],
          },
        },
        take: 500,
      }),
      prisma.employerSubscription.findMany({
        where: {
          active: true,
          expiresAt: { lte: now },
        },
        select: {
          employerId: true,
          employer: { select: { userId: true } },
        },
        take: 500,
      }),
    ]);

    const jobNotifications = jobsToExpire.flatMap((job) => [
      {
        userId: job.employer.userId,
        type: NotificationType.EXPIRY,
        title: "Job posting expired",
        body: `"${job.title}" expired and is no longer live.`,
      },
      ...job.applications.map((application) => ({
        userId: application.candidateUserId,
        type: NotificationType.EXPIRY,
        title: "Job posting expired",
        body: `A job you applied to expired: "${job.title}".`,
      })),
    ]);

    const subscriptionNotifications = subscriptionsToExpire.map((subscription) => ({
      userId: subscription.employer.userId,
      type: NotificationType.EXPIRY,
      title: "Subscription expired",
      body: "Your posting subscription expired. Renew to publish new jobs.",
    }));

    const jobIds = jobsToExpire.map((j) => j.id);
    const subscriptionEmployerIds = subscriptionsToExpire.map((s) => s.employerId);
    const allNotifications = [...jobNotifications, ...subscriptionNotifications];

    await prisma.$transaction([
      ...(jobIds.length
        ? [
          prisma.jobPosting.updateMany({
            where: { id: { in: jobIds } },
            data: { status: JobStatus.EXPIRED },
          }),
        ]
        : []),
      ...(subscriptionEmployerIds.length
        ? [
          prisma.employerSubscription.updateMany({
            where: { employerId: { in: subscriptionEmployerIds } },
            data: { active: false, tokensRemaining: 0 },
          }),
        ]
        : []),
      ...(allNotifications.length
        ? [prisma.notification.createMany({ data: allNotifications })]
        : []),
    ]);

    logApiInfo(context, "lifecycle processed", {
      expiredJobs: jobsToExpire.length,
      expiredSubscriptions: subscriptionsToExpire.length,
    });

    return NextResponse.json({
      success: true,
      expiredJobs: jobsToExpire.length,
      expiredSubscriptions: subscriptionsToExpire.length,
    });
  } catch (error) {
    logApiError(context, error);
    return jsonError(context, 500, "Lifecycle cron failed.");
  }
}
