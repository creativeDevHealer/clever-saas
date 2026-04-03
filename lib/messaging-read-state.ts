import { Prisma, UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export async function countUnreadMessagesForCandidate(conversation: {
  id: string;
  candidateLastReadAt: Date | null;
}): Promise<number> {
  const where: Prisma.MessageWhereInput = {
    conversationId: conversation.id,
    sender: { role: UserRole.EMPLOYER },
  };
  if (conversation.candidateLastReadAt) {
    where.createdAt = { gt: conversation.candidateLastReadAt };
  }
  return prisma.message.count({ where });
}

export async function countUnreadMessagesForEmployer(conversation: {
  id: string;
  employerLastReadAt: Date | null;
}): Promise<number> {
  const where: Prisma.MessageWhereInput = {
    conversationId: conversation.id,
    sender: { role: UserRole.CANDIDATE },
  };
  if (conversation.employerLastReadAt) {
    where.createdAt = { gt: conversation.employerLastReadAt };
  }
  return prisma.message.count({ where });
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
