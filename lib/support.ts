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
  /** Operator-only note (PRD §9.4). Always false in user-facing payloads. */
  internalNote: boolean;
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
  /** Triage label (PRD §9.3). Null in user-facing payloads. */
  tag: string | null;
  /** Set when an operator closed the conversation (PRD §9.2). */
  closedAt: string | null;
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
  /** Optional so callers selecting the older shape still typecheck. */
  internalNote?: boolean;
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
  tag?: string | null;
  closedAt?: Date | null;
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
    internalNote: message.internalNote ?? false,
    createdAt: message.createdAt.toISOString(),
    attachments: parseAttachments(message.attachments),
    sender: message.sender ? { id: message.sender.id, fullName: message.sender.fullName } : null,
  };
}

export function serializeThread(thread: RawThread): SerializedSupportThread {
  const messages = thread.messages.map(serializeMessage);
  const userLastReadAt = thread.userLastReadAt?.getTime() ?? 0;
  const operatorLastReadAt = thread.operatorLastReadAt?.getTime() ?? 0;

  // Internal notes never count as unread for either side: they are not
  // addressed to the user, and the operator wrote them.
  const unreadForUser = messages.filter(
    (m) =>
      m.fromOperator && !m.internalNote && new Date(m.createdAt).getTime() > userLastReadAt,
  ).length;
  const unreadForOperator = messages.filter(
    (m) =>
      !m.fromOperator && !m.internalNote && new Date(m.createdAt).getTime() > operatorLastReadAt,
  ).length;

  return {
    id: thread.id,
    userId: thread.userId,
    userLastReadAt: thread.userLastReadAt?.toISOString() ?? null,
    operatorLastReadAt: thread.operatorLastReadAt?.toISOString() ?? null,
    lastMessageAt: thread.lastMessageAt?.toISOString() ?? null,
    createdAt: thread.createdAt.toISOString(),
    tag: thread.tag ?? null,
    closedAt: thread.closedAt?.toISOString() ?? null,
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
  internalNote: true,
  createdAt: true,
  attachments: true,
  sender: { select: { id: true, fullName: true } },
} as const;

/**
 * Internal notes (PRD §9.4) are operator-only and must never reach the
 * user's own thread. The exclusion is applied in the database query rather
 * than filtered after loading, so a future caller that forgets to filter
 * still can't leak them — `includeInternalNotes` has to be asked for
 * explicitly, and only the admin console asks.
 */
function threadSelect(includeInternalNotes: boolean) {
  return {
    id: true,
    userId: true,
    userLastReadAt: true,
    operatorLastReadAt: true,
    lastMessageAt: true,
    createdAt: true,
    tag: true,
    closedAt: true,
    user: { select: { id: true, fullName: true, email: true, role: true } },
    messages: {
      ...(includeInternalNotes ? {} : { where: { internalNote: false } }),
      select: MESSAGE_SELECT,
      orderBy: { createdAt: "asc" as const },
    },
  } as const;
}

/** Admin-side load. Includes internal notes. */
export async function loadFullThread(threadId: string): Promise<RawThread | null> {
  return prisma.supportThread.findUnique({
    where: { id: threadId },
    select: threadSelect(true),
  }) as unknown as Promise<RawThread | null>;
}

/** User-side load. Internal notes are excluded at the query level. */
export async function loadFullThreadByUser(userId: string): Promise<RawThread | null> {
  return prisma.supportThread.findUnique({
    where: { userId },
    select: threadSelect(false),
  }) as unknown as Promise<RawThread | null>;
}
