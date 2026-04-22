import { prisma } from "@/lib/prisma";

type UnreadSummaryRow = {
  unread_messages: bigint;
  unread_threads: bigint;
};

type UnreadPerConversationRow = {
  conversationId: string;
  n: bigint;
};

export type UnreadSummary = {
  unreadMessages: number;
  unreadThreads: number;
};

export async function getUnreadSummaryForCandidate(
  candidateId: string,
): Promise<UnreadSummary> {
  const rows = await prisma.$queryRaw<UnreadSummaryRow[]>`
    SELECT
      COUNT(*) AS unread_messages,
      COUNT(DISTINCT m."conversationId") AS unread_threads
    FROM "Message" m
    JOIN "Conversation" c ON c."id" = m."conversationId"
    JOIN "User" u ON u."id" = m."senderId"
    WHERE c."candidateId" = ${candidateId}
      AND u."role" = 'EMPLOYER'::"UserRole"
      AND (c."candidateLastReadAt" IS NULL OR m."createdAt" > c."candidateLastReadAt")
  `;
  const r = rows[0];
  return {
    unreadMessages: r ? Number(r.unread_messages) : 0,
    unreadThreads: r ? Number(r.unread_threads) : 0,
  };
}

export async function getUnreadSummaryForEmployer(
  employerId: string,
): Promise<UnreadSummary> {
  const rows = await prisma.$queryRaw<UnreadSummaryRow[]>`
    SELECT
      COUNT(*) AS unread_messages,
      COUNT(DISTINCT m."conversationId") AS unread_threads
    FROM "Message" m
    JOIN "Conversation" c ON c."id" = m."conversationId"
    JOIN "User" u ON u."id" = m."senderId"
    WHERE c."employerId" = ${employerId}
      AND u."role" = 'CANDIDATE'::"UserRole"
      AND (c."employerLastReadAt" IS NULL OR m."createdAt" > c."employerLastReadAt")
  `;
  const r = rows[0];
  return {
    unreadMessages: r ? Number(r.unread_messages) : 0,
    unreadThreads: r ? Number(r.unread_threads) : 0,
  };
}

export async function getUnreadCountsByConversationForCandidate(
  candidateId: string,
): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<UnreadPerConversationRow[]>`
    SELECT m."conversationId" AS "conversationId", COUNT(*) AS n
    FROM "Message" m
    JOIN "Conversation" c ON c."id" = m."conversationId"
    JOIN "User" u ON u."id" = m."senderId"
    WHERE c."candidateId" = ${candidateId}
      AND u."role" = 'EMPLOYER'::"UserRole"
      AND (c."candidateLastReadAt" IS NULL OR m."createdAt" > c."candidateLastReadAt")
    GROUP BY m."conversationId"
  `;
  return new Map(rows.map((r) => [r.conversationId, Number(r.n)]));
}

export async function getUnreadCountsByConversationForEmployer(
  employerId: string,
): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<UnreadPerConversationRow[]>`
    SELECT m."conversationId" AS "conversationId", COUNT(*) AS n
    FROM "Message" m
    JOIN "Conversation" c ON c."id" = m."conversationId"
    JOIN "User" u ON u."id" = m."senderId"
    WHERE c."employerId" = ${employerId}
      AND u."role" = 'CANDIDATE'::"UserRole"
      AND (c."employerLastReadAt" IS NULL OR m."createdAt" > c."employerLastReadAt")
    GROUP BY m."conversationId"
  `;
  return new Map(rows.map((r) => [r.conversationId, Number(r.n)]));
}

export async function markConversationReadForCandidate(conversationId: string, at: Date) {
  await prisma.$executeRaw`
    UPDATE "Conversation"
    SET "candidateLastReadAt" = ${at}
    WHERE "id" = ${conversationId}
  `;
}

export async function markConversationReadForEmployer(conversationId: string, at: Date) {
  await prisma.$executeRaw`
    UPDATE "Conversation"
    SET "employerLastReadAt" = ${at}
    WHERE "id" = ${conversationId}
  `;
}
