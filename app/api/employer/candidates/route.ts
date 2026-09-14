import { NextResponse } from "next/server";

import { visibleAccountWhere } from "@/lib/account-visibility";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { serverErrorResponse } from "@/lib/api";
import { buildEmployerMaskedIdentity, redactEmailForEmployer } from "@/lib/employer-candidate-privacy";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type CandidateRow = {
  applicationId?: string;
  candidateId: string;
  candidateUserId?: string;
  candidateName: string;
  candidateEmail?: string | null;
  candidatePhone?: string | null;
  agentType?: string | null;
  profilePictureUrl?: string | null;
  experienceMonths?: number | null;
  totalSalaryExpectation?: number | null;
  jobId?: string;
  jobTitle?: string;
  stage?: "NEW" | "CONTACTED" | "INTERVIEW" | "HIRED";
  note?: string | null;
  fitPercent: number;
  updatedAt?: Date;
  shortlisted?: boolean;
  hasConversation?: boolean;
  rejected?: boolean;
  /** Candidate also submitted an Application for this job. Only meaningful
   *  in the Recommendations view — used by the UI to show an "Applied"
   *  badge and swap Invite→post-application actions. */
  applied?: boolean;
  /** Employer has sent an invite to this candidate for this job. Used to
   *  mark the Invite button as "Invitation sent" (disabled). */
  invited?: boolean;
  /** Employer flagged this candidate as not relevant for this job. Used
   *  to push the card to the bottom with a visual label. Reversible. */
  notRelevant?: boolean;
};

const stageMap: Record<string, "NEW" | "CONTACTED" | "INTERVIEW" | "HIRED" | undefined> = {
  all: undefined,
  new: "NEW",
  contacted: "CONTACTED",
  interview: "INTERVIEW",
  hired: "HIRED",
};

function toMonthIndex(year: number, month: number) {
  const safeMonth = Math.max(1, Math.min(12, month));
  return year * 12 + (safeMonth - 1);
}

function computeExperienceMonths(
  entries: Array<{
    startYear: number;
    startMonth: number;
    endYear: number | null;
    endMonth: number | null;
    isCurrent: boolean;
  }>,
) {
  if (!entries.length) return null;
  const now = new Date();
  const nowIdx = toMonthIndex(now.getFullYear(), now.getMonth() + 1);
  const ranges: Array<{ start: number; end: number }> = [];

  for (const entry of entries) {
    const startIdx = toMonthIndex(entry.startYear, entry.startMonth);
    const endIdx =
      entry.isCurrent || !entry.endYear || !entry.endMonth
        ? nowIdx
        : toMonthIndex(entry.endYear, entry.endMonth);
    const start = Math.min(startIdx, endIdx);
    const end = Math.max(startIdx, endIdx);
    if (end >= start) {
      ranges.push({ start, end });
    }
  }

  if (!ranges.length) return null;
  ranges.sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (!last) {
      merged.push(range);
      continue;
    }
    if (range.start <= last.end + 1) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push(range);
    }
  }

  const total = merged.reduce((sum, range) => sum + (range.end - range.start + 1), 0);
  return Math.max(0, total);
}

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/candidates");
  const auth = await requireSession(["EMPLOYER"]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const source = (searchParams.get("source") ?? "applied").trim().toLowerCase();
    const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
    const stage = stageMap[searchParams.get("stage") ?? "all"];
    const agentType = searchParams.get("agentType")?.trim() ?? "";
    const jobId = searchParams.get("jobId")?.trim() ?? "";
    const shortlistedOnly =
      searchParams.get("shortlisted") === "1" ||
      searchParams.get("shortlisted") === "true";

    if (source === "matched") {
      if (!jobId) {
        return NextResponse.json({ error: "jobId is required" }, { status: 400 });
      }

      // System Recommendations are part of the standard job-posting
      // flow — employers can see candidates the matcher scored against
      // their own job. PRD §2's paid feature is the *standalone*
      // candidate-database search at /api/candidates/search, not this
      // per-job matched view. Identity (name/email/phone) here is
      // still masked until the candidate actually applies; only
      // applicants get unmasked data.

      const job = await prisma.jobPosting.findFirst({
        where: { id: jobId, employerId: auth.user.employer.id },
        select: { id: true, title: true },
      });

      if (!job) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 });
      }

      const matches = await prisma.candidateJobMatch.findMany({
        where: {
          jobId: job.id,
          scorePercent: { gte: 50 },
          candidate: {
            user: visibleAccountWhere,
            agentType: agentType
              ? { contains: agentType, mode: "insensitive" as const }
              : undefined,
            favorites: shortlistedOnly
              ? {
                some: {
                  employerId: auth.user.employer.id,
                },
              }
              : undefined,
          },
        },
        include: {
          candidate: {
            include: {
              user: {
                select: { fullName: true, firstName: true, lastName: true, email: true, id: true },
              },
              employmentHistory: {
                select: {
                  startMonth: true,
                  startYear: true,
                  endMonth: true,
                  endYear: true,
                  isCurrent: true,
                },
              },
            },
          },
        },
        orderBy: [{ scorePercent: "desc" }, { updatedAt: "desc" }],
      });

      const matchCandidateIds = matches.map((m: (typeof matches)[number]) => m.candidate.id);
      const [
        appliedRowsForJob,
        rejectionRowsMatched,
        invitationRows,
        notRelevantRows,
        conversations,
      ] = await Promise.all([
        matchCandidateIds.length
          ? prisma.application.findMany({
            where: {
              employerId: auth.user.employer.id,
              jobId: job.id,
              candidateId: { in: matchCandidateIds },
            },
            select: { candidateId: true },
          })
          : Promise.resolve([] as Array<{ candidateId: string }>),
        matchCandidateIds.length
          ? prisma.employerCandidateJobRejection.findMany({
            where: {
              employerId: auth.user.employer.id,
              jobId: job.id,
              candidateId: { in: matchCandidateIds },
            },
            select: { candidateId: true },
          })
          : Promise.resolve([] as Array<{ candidateId: string }>),
        matchCandidateIds.length
          ? (prisma as any).invitation.findMany({
            where: {
              employerId: auth.user.employer.id,
              jobId: job.id,
              candidateId: { in: matchCandidateIds },
            },
            select: { candidateId: true },
          })
          : Promise.resolve([] as Array<{ candidateId: string }>),
        matchCandidateIds.length
          ? (prisma as any).employerCandidateNotRelevant.findMany({
            where: {
              employerId: auth.user.employer.id,
              jobId: job.id,
              candidateId: { in: matchCandidateIds },
            },
            select: { candidateId: true },
          })
          : Promise.resolve([] as Array<{ candidateId: string }>),
        matchCandidateIds.length
          ? prisma.conversation.findMany({
            where: {
              employerId: auth.user.employer.id,
              jobId: job.id,
              candidateId: { in: matchCandidateIds },
            },
            select: {
              id: true,
              candidateId: true,
              jobId: true,
            },
          })
          : Promise.resolve([] as Array<{ id: string; candidateId: string; jobId: string | null }>),
      ]);
      const appliedCandidateIds = new Set(
        appliedRowsForJob.map((r: { candidateId: string }) => r.candidateId),
      );
      const rejectedMatchedIds = new Set(
        rejectionRowsMatched.map((r: { candidateId: string }) => r.candidateId),
      );
      const invitedIds = new Set(
        (invitationRows as Array<{ candidateId: string }>).map((r) => r.candidateId),
      );
      const notRelevantIds = new Set(
        (notRelevantRows as Array<{ candidateId: string }>).map((r) => r.candidateId),
      );

      type MatchRow = (typeof matches)[number];
      const rows: CandidateRow[] = matches.map((match: MatchRow) => {
        const identityRevealed = appliedCandidateIds.has(match.candidate.id);
        const candidateName = identityRevealed
          ? match.candidate.user.fullName
          : buildEmployerMaskedIdentity({
            fullName: match.candidate.user.fullName,
            firstName: match.candidate.user.firstName,
            lastName: match.candidate.user.lastName,
          }).fullName;

        const experienceMonths = computeExperienceMonths(
          (match.candidate as {
            employmentHistory?: Array<{
              startMonth: number;
              startYear: number;
              endMonth: number | null;
              endYear: number | null;
              isCurrent: boolean;
            }>;
          }).employmentHistory ?? [],
        );

        return {
          candidateId: match.candidate.id,
          candidateUserId: match.candidate.user.id,
          candidateName,
          candidateEmail: redactEmailForEmployer(match.candidate.user.email, !identityRevealed),
          agentType: match.candidate.agentType,
          profilePictureUrl: match.candidate.profilePictureUrl ?? null,
          experienceMonths,
          totalSalaryExpectation: match.candidate.totalSalaryExpectation ?? null,
          jobId: job.id,
          jobTitle: job.title,
          fitPercent: match.scorePercent,
          updatedAt: match.updatedAt,
          hasConversation: false,
        };
      });

      for (const row of rows) {
        row.rejected = rejectedMatchedIds.has(row.candidateId);
        row.applied = appliedCandidateIds.has(row.candidateId);
        row.invited = invitedIds.has(row.candidateId);
        row.notRelevant = notRelevantIds.has(row.candidateId);
      }

      rows.sort((a, b) => {
        const aNR = a.notRelevant ? 1 : 0;
        const bNR = b.notRelevant ? 1 : 0;
        if (aNR !== bNR) return aNR - bNR;
        return b.fitPercent - a.fitPercent;
      });

      if (conversations.length > 0) {
        type ConversationItem = (typeof conversations)[number];
        const conversationIds = conversations.map((c: ConversationItem) => c.id);
        const messagesWithEmployer = await prisma.message.findMany({
          where: {
            conversationId: { in: conversationIds },
            senderId: auth.user.id,
          },
          select: {
            conversationId: true,
          },
          distinct: ["conversationId"],
        });

        type MessageItem = (typeof messagesWithEmployer)[number];
        const conversationIdsWithMessages = new Set(messagesWithEmployer.map((m: MessageItem) => m.conversationId));
        const keysWithMessages = new Set<string>();
        for (const conversation of conversations) {
          if (conversationIdsWithMessages.has(conversation.id)) {
            keysWithMessages.add(`${conversation.candidateId}:${conversation.jobId ?? "null"}`);
          }
        }

        for (const row of rows) {
          row.hasConversation = keysWithMessages.has(`${row.candidateId}:${row.jobId ?? "null"}`);
        }
      }

      return NextResponse.json({ candidates: rows });
    }

    if (source === "invited") {
      // Surface candidates the employer has personally invited but who
      // haven't necessarily applied yet — backs the Applied/Invited
      // toggle on the My Candidates page so the employer can see what
      // they've already reached out about.
      const invitations = await (prisma as any).invitation.findMany({
        where: {
          employerId: auth.user.employer.id,
          ...(jobId ? { jobId } : {}),
          candidate: {
            user: visibleAccountWhere,
            agentType: agentType
              ? { contains: agentType, mode: "insensitive" as const }
              : undefined,
          },
          OR: q
            ? [
                { candidate: { user: { fullName: { contains: q, mode: "insensitive" } } } },
                { job: { title: { contains: q, mode: "insensitive" } } },
              ]
            : undefined,
        },
        include: {
          candidate: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                  phone: true,
                },
              },
              employmentHistory: {
                select: {
                  startMonth: true,
                  startYear: true,
                  endMonth: true,
                  endYear: true,
                  isCurrent: true,
                },
              },
            },
          },
          job: {
            select: { id: true, title: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      type InviteRow = {
        id: string;
        candidateId: string;
        jobId: string;
        createdAt: Date;
        candidate: {
          id: string;
          agentType: string | null;
          profilePictureUrl: string | null;
          totalSalaryExpectation: number | null;
          user: {
            id: string;
            fullName: string;
            firstName: string | null;
            lastName: string | null;
            email: string;
            phone: string | null;
          };
          employmentHistory: Array<{
            startMonth: number;
            startYear: number;
            endMonth: number | null;
            endYear: number | null;
            isCurrent: boolean;
          }>;
        };
        job: { id: string; title: string };
      };
      const invList = invitations as InviteRow[];

      const inviteCandidateIds = invList.map((i) => i.candidateId);
      const inviteJobIds = invList.map((i) => i.jobId);
      const [matchesForInvites, applicationsForInvites] = await Promise.all([
        inviteCandidateIds.length
          ? prisma.candidateJobMatch.findMany({
              where: {
                candidateId: { in: inviteCandidateIds },
                jobId: { in: inviteJobIds },
              },
              select: { candidateId: true, jobId: true, scorePercent: true },
            })
          : Promise.resolve([] as Array<{ candidateId: string; jobId: string; scorePercent: number }>),
        inviteCandidateIds.length
          ? prisma.application.findMany({
              where: {
                employerId: auth.user.employer.id,
                candidateId: { in: inviteCandidateIds },
                jobId: { in: inviteJobIds },
              },
              select: { candidateId: true, jobId: true },
            })
          : Promise.resolve([] as Array<{ candidateId: string; jobId: string }>),
      ]);
      const matchByPair = new Map<string, number>();
      for (const m of matchesForInvites) {
        matchByPair.set(`${m.candidateId}:${m.jobId}`, m.scorePercent);
      }
      const appliedKeys = new Set(
        applicationsForInvites.map((a) => `${a.candidateId}:${a.jobId}`),
      );

      const inviteRows: CandidateRow[] = invList.map((inv) => {
        const pairKey = `${inv.candidateId}:${inv.jobId}`;
        const applied = appliedKeys.has(pairKey);
        const identityRevealed = applied;
        const candidateName = identityRevealed
          ? inv.candidate.user.fullName
          : buildEmployerMaskedIdentity({
              fullName: inv.candidate.user.fullName,
              firstName: inv.candidate.user.firstName,
              lastName: inv.candidate.user.lastName,
            }).fullName;
        return {
          candidateId: inv.candidate.id,
          candidateUserId: inv.candidate.user.id,
          candidateName,
          candidateEmail: redactEmailForEmployer(inv.candidate.user.email, !identityRevealed),
          candidatePhone: identityRevealed ? inv.candidate.user.phone : null,
          agentType: inv.candidate.agentType,
          profilePictureUrl: inv.candidate.profilePictureUrl,
          experienceMonths: computeExperienceMonths(inv.candidate.employmentHistory ?? []),
          totalSalaryExpectation: inv.candidate.totalSalaryExpectation,
          jobId: inv.job.id,
          jobTitle: inv.job.title,
          stage: "NEW",
          fitPercent: matchByPair.get(pairKey) ?? 0,
          updatedAt: inv.createdAt,
          invited: true,
          applied,
          // We pass the invitation id as `applicationId` so React keys
          // are unique. The page disables stage advance for invited-only
          // rows since there's no Application to PATCH.
          applicationId: inv.id,
        };
      });

      return NextResponse.json({ candidates: inviteRows });
    }

    const applications = await prisma.application.findMany({
      where: {
        employerId: auth.user.employer.id,
        ...(jobId ? { jobId } : {}),
        stage: stage ?? undefined,
        candidate: {
          // Suspended / banned / deleted candidates are hidden.
          user: visibleAccountWhere,
          agentType: agentType
            ? { contains: agentType, mode: "insensitive" as const }
            : undefined,
          favorites: shortlistedOnly
            ? {
              some: {
                employerId: auth.user.employer.id,
              },
            }
            : undefined,
        },
        OR: q
          ? [
            { candidateUser: { fullName: { contains: q, mode: "insensitive" } } },
            { job: { title: { contains: q, mode: "insensitive" } } },
          ]
          : undefined,
      },
      include: {
        candidate: true,
        candidateUser: {
          select: { fullName: true, firstName: true, lastName: true, email: true, id: true, phone: true },
        },
        job: {
          select: { title: true, id: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    type ApplicationItem = (typeof applications)[number];
    const candidateIds = Array.from(new Set(applications.map((application: ApplicationItem) => application.candidateId)));
    const jobIds = Array.from(new Set(applications.map((application: ApplicationItem) => application.jobId)));

    const [matches, favorites, conversations, histories, rejectionList, notRelevantList] = await Promise.all([
      prisma.candidateJobMatch.findMany({
        where: {
          candidateId: { in: candidateIds },
          jobId: { in: jobIds },
        },
      }),
      prisma.employerCandidateFavorite.findMany({
        where: {
          employerId: auth.user.employer.id,
          candidateId: { in: candidateIds },
        },
        select: { candidateId: true },
      }),
      prisma.conversation.findMany({
        where: {
          employerId: auth.user.employer.id,
          candidateId: { in: candidateIds },
        },
        select: {
          id: true,
          candidateId: true,
          jobId: true,
        },
      }),
      prisma.employmentHistory.findMany({
        where: {
          candidateId: { in: candidateIds },
        },
        select: {
          candidateId: true,
          startMonth: true,
          startYear: true,
          endMonth: true,
          endYear: true,
          isCurrent: true,
        },
      }),
      prisma.employerCandidateJobRejection.findMany({
        where: {
          employerId: auth.user.employer.id,
          candidateId: { in: candidateIds },
          jobId: { in: jobIds },
        },
        select: { candidateId: true, jobId: true },
      }),
      candidateIds.length && jobIds.length
        ? (prisma as any).employerCandidateNotRelevant.findMany({
          where: {
            employerId: auth.user.employer.id,
            candidateId: { in: candidateIds },
            jobId: { in: jobIds },
          },
          select: { candidateId: true, jobId: true },
        })
        : Promise.resolve([] as Array<{ candidateId: string; jobId: string }>),
    ]);

    const matchByPair = new Map<string, number>();
    for (const match of matches) {
      matchByPair.set(`${match.candidateId}:${match.jobId}`, match.scorePercent);
    }

    type FavoriteItem = (typeof favorites)[number];
    const shortlistedCandidateIds = new Set(favorites.map((favorite: FavoriteItem) => favorite.candidateId));

    type ConversationItem = (typeof conversations)[number];
    const conversationIds = conversations.map((c: ConversationItem) => c.id);
    const messagesWithEmployer = await prisma.message.findMany({
      where: {
        conversationId: { in: conversationIds },
        senderId: auth.user.id,
      },
      select: {
        conversationId: true,
      },
      distinct: ["conversationId"],
    });

    type MessageItem = (typeof messagesWithEmployer)[number];
    const conversationIdsWithMessages = new Set(messagesWithEmployer.map((m: MessageItem) => m.conversationId));
    const conversationKeysWithMessages = new Set<string>();
    for (const conversation of conversations) {
      if (conversationIdsWithMessages.has(conversation.id)) {
        const key = `${conversation.candidateId}:${conversation.jobId ?? "null"}`;
        conversationKeysWithMessages.add(key);
      }
    }

    const historyByCandidate = new Map<string, Array<{
      startMonth: number;
      startYear: number;
      endMonth: number | null;
      endYear: number | null;
      isCurrent: boolean;
    }>>();
    for (const entry of histories) {
      const list = historyByCandidate.get(entry.candidateId) ?? [];
      list.push({
        startMonth: entry.startMonth,
        startYear: entry.startYear,
        endMonth: entry.endMonth,
        endYear: entry.endYear,
        isCurrent: entry.isCurrent,
      });
      historyByCandidate.set(entry.candidateId, list);
    }

    const rejectedPairKeys = new Set(
      rejectionList.map((r: { candidateId: string; jobId: string }) => `${r.candidateId}:${r.jobId}`),
    );
    const notRelevantPairKeys = new Set(
      (notRelevantList as Array<{ candidateId: string; jobId: string }>).map(
        (r) => `${r.candidateId}:${r.jobId}`,
      ),
    );

    const rows: CandidateRow[] = applications.map((application: ApplicationItem) => {
      const matchKey = `${application.candidateId}:${application.jobId}`;
      const conversationKey = `${application.candidateId}:${application.jobId}`;
      const hasConversation = conversationKeysWithMessages.has(conversationKey);

      const candidateName = application.candidateUser.fullName;

      const experienceMonths = computeExperienceMonths(historyByCandidate.get(application.candidateId) ?? []);

      return {
        applicationId: application.id,
        candidateId: application.candidate.id,
        candidateUserId: application.candidateUser.id,
        candidateName,
        candidateEmail: application.candidateUser.email,
        candidatePhone: application.candidateUser.phone,
        agentType: application.candidate.agentType,
        profilePictureUrl: application.candidate.profilePictureUrl ?? null,
        experienceMonths,
        totalSalaryExpectation: application.candidate.totalSalaryExpectation ?? null,
        jobId: application.job.id,
        jobTitle: application.job.title,
        stage: application.stage,
        note: application.note,
        fitPercent: matchByPair.get(matchKey) ?? 0,
        updatedAt: application.updatedAt,
        shortlisted: shortlistedCandidateIds.has(application.candidate.id),
        hasConversation,
        rejected: rejectedPairKeys.has(`${application.candidateId}:${application.jobId}`),
        notRelevant: notRelevantPairKeys.has(`${application.candidateId}:${application.jobId}`),
      };
    });

    rows.sort((a, b) => {
      const aNR = a.notRelevant ? 1 : 0;
      const bNR = b.notRelevant ? 1 : 0;
      if (aNR !== bNR) return aNR - bNR;
      if (b.fitPercent !== a.fitPercent) return b.fitPercent - a.fitPercent;
      const aTime = a.updatedAt ? a.updatedAt.getTime() : 0;
      const bTime = b.updatedAt ? b.updatedAt.getTime() : 0;
      return bTime - aTime;
    });

    return NextResponse.json({ candidates: rows });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/candidates");
  const auth = await requireSession(["EMPLOYER"]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  try {
    const body = (await request.json()) as {
      applicationId?: string;
      stage?: "NEW" | "CONTACTED" | "INTERVIEW" | "HIRED";
    };
    if (!body.applicationId || !body.stage) {
      return NextResponse.json({ error: "applicationId and stage are required" }, { status: 400 });
    }

    const application = await prisma.application.findFirst({
      where: {
        id: body.applicationId,
        employerId: auth.user.employer.id,
      },
      select: {
        id: true,
        candidateUserId: true,
        stage: true,
        jobId: true,
      },
    });

    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    await prisma.application.update({
      where: {
        id: application.id,
      },
      data: {
        stage: body.stage,
      },
    });

    if (application.stage !== body.stage) {
      // Map the pipeline stage enum to its Hebrew label. Mirrors
      // employerCandidates.stage* in messages/he.json — keep aligned.
      const STAGE_LABELS_HE: Record<string, string> = {
        NEW: "חדש",
        CONTACTED: "נוצר קשר",
        INTERVIEW: "ראיון",
        HIRED: "התקבל",
      };
      const stageLabel = STAGE_LABELS_HE[body.stage] ?? body.stage;
      // Treat stage updates as a generic "your application changed"
      // message — they get the in-app record always; channels honour
      // the user's MESSAGE preferences.
      await notify(application.candidateUserId, {
        type: "MESSAGE",
        title: "עדכון סטאטוס מועמדות",
        body: `המועמדות שלך הועברה ל: ${stageLabel}`,
        jobId: application.jobId,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
