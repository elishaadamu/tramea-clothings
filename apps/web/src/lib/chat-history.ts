import { db, type Prisma } from "@tramea/database";
import { getDefaultStore } from "./audit";

export const CHAT_HISTORY_TEMPLATE_KEY = "concierge-chat-history";
const MAX_STORED_MESSAGES = 24;

export interface StoredChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

function normalizeMessages(raw: unknown): StoredChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: StoredChatMessage[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") continue;
    const cleanContent = content.trim().slice(0, role === "user" ? 600 : 2500);
    if (!cleanContent) continue;
    const idRaw = (item as { id?: unknown }).id;
    const createdRaw = (item as { createdAt?: unknown }).createdAt;
    out.push({
      id: typeof idRaw === "string" && idRaw.trim() ? idRaw : `saved-${i}`,
      role,
      content: cleanContent,
      createdAt:
        typeof createdRaw === "string" && createdRaw.trim()
          ? createdRaw
          : new Date().toISOString(),
    });
  }
  return out.slice(-MAX_STORED_MESSAGES);
}

export async function getUserChatHistory(userId: string): Promise<StoredChatMessage[]> {
  try {
    const store = await getDefaultStore();
    const record = await db.notification.findFirst({
      where: {
        storeId: store.id,
        templateKey: CHAT_HISTORY_TEMPLATE_KEY,
        recipient: userId,
      },
      orderBy: { createdAt: "desc" },
      select: { metadata: true },
    });
    const meta = record?.metadata;
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) return [];
    return normalizeMessages((meta as { messages?: unknown }).messages);
  } catch {
    return [];
  }
}

export async function saveUserChatHistory(
  userId: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Promise<void> {
  const nowIso = new Date().toISOString();
  const capped = normalizeMessages(
    messages.map((m, idx) => ({
      id: `m-${Date.now()}-${idx}`,
      role: m.role,
      content: m.content,
      createdAt: nowIso,
    }))
  );
  if (capped.length === 0) return;

  const store = await getDefaultStore();
  const existing = await db.notification.findFirst({
    where: {
      storeId: store.id,
      templateKey: CHAT_HISTORY_TEMPLATE_KEY,
      recipient: userId,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  const metadata: Prisma.InputJsonValue = {
    messages: capped.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
    })),
    updatedAt: nowIso,
  };

  if (existing) {
    await db.notification.update({
      where: { id: existing.id },
      data: { metadata, sentAt: new Date(), status: "SAVED" },
    });
  } else {
    await db.notification.create({
      data: {
        storeId: store.id,
        recipient: userId,
        channel: "CONCIERGE_CHAT",
        templateKey: CHAT_HISTORY_TEMPLATE_KEY,
        subject: "Concierge Chat History",
        status: "SAVED",
        metadata,
        sentAt: new Date(),
      },
    });
  }
}

export async function clearUserChatHistory(userId: string): Promise<void> {
  const store = await getDefaultStore();
  await db.notification.deleteMany({
    where: {
      storeId: store.id,
      templateKey: CHAT_HISTORY_TEMPLATE_KEY,
      recipient: userId,
    },
  });
}
