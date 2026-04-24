import { prisma } from "@/lib/prisma";

export type SupportAttachment = {
  name: string;
  url: string;
  path: string;
  size: number;
  mimeType: string;
};

export type SerializedSupportMessage = {
  id: string;
  body: string;
  fromOperator: boolean;
  createdAt: string;
  attachments: SupportAttachment[];
  sender: { id: string; fullName: string } | null;
};

export type SerializedSupportThread = {
  id: string;
  userId: string;
  userLastReadAt: string | null;
  operatorLastReadAt: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  user: { id: string; fullName: string; email: string; role: string | null } | null;
  messages: SerializedSupportMessage[];
  unreadForUser: number;
  unreadForOperator: number;
};

export async function getOrCreateThreadForUser(userId: string) {
  const existing = await (prisma as unknown as {
    supportThread: {
      findUnique: (args: { where: { userId: string } }) => Promise<{ id: string } | null>;
    };
  }).supportThread.findUnique({ where: { userId } });

  if (existing) return existing;

  return (prisma as unknown as {
    supportThread: {
      create: (args: { data: { userId: string } }) => Promise<{ id: string }>;
    };
  }).supportThread.create({ data: { userId } });
}

type RawMessage = {
  id: string;
  body: string;
  fromOperator: boolean;
  createdAt: Date;
  attachments: unknown;
  sender: { id: string; fullName: string } | null;
};

type RawThread = {
  id: string;
  userId: string;
  userLastReadAt: Date | null;
  operatorLastReadAt: Date | null;
  lastMessageAt: Date | null;
  createdAt: Date;
  user: { id: string; fullName: string; email: string; role: string | null } | null;
  messages: RawMessage[];
};

function parseAttachments(value: unknown): SupportAttachment[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is SupportAttachment =>
        !!item &&
        typeof item === "object" &&
        typeof (item as { url?: unknown }).url === "string" &&
        typeof (item as { name?: unknown }).name === "string",
    )
    .map((item) => ({
      name: item.name,
      url: item.url,
      path: typeof item.path === "string" ? item.path : "",
      size: typeof item.size === "number" ? item.size : 0,
      mimeType: typeof item.mimeType === "string" ? item.mimeType : "application/octet-stream",
    }));
}

export function serializeMessage(message: RawMessage): SerializedSupportMessage {
  return {
    id: message.id,
    body: message.body,
    fromOperator: message.fromOperator,
    createdAt: message.createdAt.toISOString(),
    attachments: parseAttachments(message.attachments),
    sender: message.sender ? { id: message.sender.id, fullName: message.sender.fullName } : null,
  };
}

export function serializeThread(thread: RawThread): SerializedSupportThread {
  const messages = thread.messages.map(serializeMessage);
  const userLastReadAt = thread.userLastReadAt?.getTime() ?? 0;
  const operatorLastReadAt = thread.operatorLastReadAt?.getTime() ?? 0;

  const unreadForUser = messages.filter(
    (m) => m.fromOperator && new Date(m.createdAt).getTime() > userLastReadAt,
  ).length;
  const unreadForOperator = messages.filter(
    (m) => !m.fromOperator && new Date(m.createdAt).getTime() > operatorLastReadAt,
  ).length;

  return {
    id: thread.id,
    userId: thread.userId,
    userLastReadAt: thread.userLastReadAt?.toISOString() ?? null,
    operatorLastReadAt: thread.operatorLastReadAt?.toISOString() ?? null,
    lastMessageAt: thread.lastMessageAt?.toISOString() ?? null,
    createdAt: thread.createdAt.toISOString(),
    user: thread.user,
    messages,
    unreadForUser,
    unreadForOperator,
  };
}

const MESSAGE_SELECT = {
  id: true,
  body: true,
  fromOperator: true,
  createdAt: true,
  attachments: true,
  sender: { select: { id: true, fullName: true } },
} as const;

const THREAD_SELECT = {
  id: true,
  userId: true,
  userLastReadAt: true,
  operatorLastReadAt: true,
  lastMessageAt: true,
  createdAt: true,
  user: { select: { id: true, fullName: true, email: true, role: true } },
  messages: {
    select: MESSAGE_SELECT,
    orderBy: { createdAt: "asc" as const },
  },
} as const;

export async function loadFullThread(threadId: string): Promise<RawThread | null> {
  return (prisma as unknown as {
    supportThread: {
      findUnique: (args: {
        where: { id: string };
        select: typeof THREAD_SELECT;
      }) => Promise<RawThread | null>;
    };
  }).supportThread.findUnique({
    where: { id: threadId },
    select: THREAD_SELECT,
  });
}

export async function loadFullThreadByUser(userId: string): Promise<RawThread | null> {
  return (prisma as unknown as {
    supportThread: {
      findUnique: (args: {
        where: { userId: string };
        select: typeof THREAD_SELECT;
      }) => Promise<RawThread | null>;
    };
  }).supportThread.findUnique({
    where: { userId },
    select: THREAD_SELECT,
  });
}
