import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import {
  clearUserChatHistory,
  getUserChatHistory,
  saveUserChatHistory,
} from "@/lib/chat-history";
import {
  buildChatbotSystemPrompt,
  getChatbotKnowledgeSnapshot,
  rankRelevantCatalogProducts,
  sanitizeChatbotReply,
  STORE_SUPPORT_EMAIL,
} from "@/lib/chatbot-context";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json(
      { messages: [] },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }
  const messages = await getUserChatHistory(session.userId);
  return NextResponse.json(
    { messages },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function DELETE() {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ cleared: true });
  }
  try {
    await clearUserChatHistory(session.userId);
    return NextResponse.json({ cleared: true });
  } catch {
    return NextResponse.json({ error: "Unable to clear chat history." }, { status: 500 });
  }
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const MAX_TURNS = 12;
const MAX_MSG_CHARS = 600;
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

interface ChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = ipHits.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 2000) {
    const oldestKey = ipHits.keys().next().value;
    if (oldestKey) ipHits.delete(oldestKey);
  }
  return false;
}

export async function POST(req: Request) {
  try {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "local";
    if (isRateLimited(ip)) {
      return NextResponse.json(
        {
          reply: `You've sent quite a few messages quickly. Please wait a couple of minutes or email us directly at [${STORE_SUPPORT_EMAIL}](mailto:${STORE_SUPPORT_EMAIL}).`,
        },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => null)) as {
      messages?: unknown;
    } | null;
    if (!body || !Array.isArray(body.messages)) {
      return NextResponse.json({ error: "Invalid chat payload." }, { status: 422 });
    }

    const sanitized: ChatMessageInput[] = body.messages
      .filter(
        (m): m is ChatMessageInput =>
          Boolean(m) &&
          typeof m === "object" &&
          ((m as { role?: string }).role === "user" ||
            (m as { role?: string }).role === "assistant") &&
          typeof (m as { content?: unknown }).content === "string"
      )
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, MAX_MSG_CHARS),
      }))
      .filter((m) => m.content.length > 0)
      .slice(-MAX_TURNS);

    const lastMessage = sanitized[sanitized.length - 1];
    if (!lastMessage || lastMessage.role !== "user") {
      return NextResponse.json({ error: "Please enter a message." }, { status: 422 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          reply: `Our live concierge assistant is temporarily offline. You can explore our [FAQ & Hair Care](/faq), [Track Order](/track), or email us anytime at [${STORE_SUPPORT_EMAIL}](mailto:${STORE_SUPPORT_EMAIL}).`,
        },
        { status: 503 }
      );
    }

    const snapshot = await getChatbotKnowledgeSnapshot();
    const userSearchText = sanitized
      .filter((m) => m.role === "user")
      .slice(-3)
      .map((m) => m.content)
      .join(" ");
    const relevantProducts = rankRelevantCatalogProducts(snapshot.catalog, userSearchText, 18);
    const systemPrompt = buildChatbotSystemPrompt(snapshot, relevantProducts);

    // Ensure conversation begins with a user turn (Gemini requirement)
    const firstUserIdx = sanitized.findIndex((m) => m.role === "user");
    const turns = firstUserIdx >= 0 ? sanitized.slice(firstUserIdx) : [lastMessage];

    const model =
      process.env.GEMINI_CHAT_MODEL?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      DEFAULT_GEMINI_MODEL;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    // Note: Gemini 3.5 Flash Lite does not accept custom temperature/topP/topK params.
    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: turns.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          thinkingConfig: { thinkingLevel: "MINIMAL" },
          maxOutputTokens: 520,
        },
      }),
    });

    const data = (await geminiRes.json()) as GeminiResponse;
    if (!geminiRes.ok || data.error) {
      return NextResponse.json(
        {
          reply: `I'm momentarily unable to respond. Please browse our [FAQ & Hair Care](/faq) or email our team at [${STORE_SUPPORT_EMAIL}](mailto:${STORE_SUPPORT_EMAIL}).`,
        },
        { status: 502 }
      );
    }

    const rawText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim() ?? "";

    if (!rawText) {
      return NextResponse.json(
        {
          reply: `I couldn't compose a reply right now. Please try rephrasing or email [${STORE_SUPPORT_EMAIL}](mailto:${STORE_SUPPORT_EMAIL}).`,
        },
        { status: 502 }
      );
    }

    const cleanReply = sanitizeChatbotReply(rawText);

    // Persist the user's latest conversation server-side when signed in
    const session = await getSessionContext();
    if (session) {
      await saveUserChatHistory(session.userId, [
        ...sanitized,
        { role: "assistant", content: cleanReply },
      ]).catch(() => {
        // Non-fatal: still return the reply even if persistence briefly fails
      });
    }

    return NextResponse.json({
      reply: cleanReply,
      model,
    });
  } catch {
    return NextResponse.json(
      {
        reply: `Something went wrong on our end. Please reach our Client Concierge at [${STORE_SUPPORT_EMAIL}](mailto:${STORE_SUPPORT_EMAIL}).`,
      },
      { status: 500 }
    );
  }
}
