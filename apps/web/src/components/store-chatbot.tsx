"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, RotateCcw, Send, X } from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const SUPPORT_EMAIL = "shop.trameaclothings@gmail.com";

const EXCLUDED_PREFIXES = [
  "/admin",
  "/checkout",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
];

const STARTER_PROMPTS = [
  "Active discount codes",
  "Shipping & returns",
  "Help me choose a wig",
  "How do I contact support?",
];

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content: `Welcome to **TRAMÉA**. I can help with sizing, virgin hair care, live discount codes, shipping, returns, or finding the right piece. For direct assistance, reach us at [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}).`,
};

function renderSafeInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches [Label](url), **bold**, or bare support email
  const pattern =
    /(\[[^\]]+\]\((?:\/(?!\/)[^)\s]*|mailto:[^)\s]+|https?:\/\/[^)\s]+)\)|\*\*[^*]+\*\*|shop\.trameaclothings@gmail\.com)/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("[")) {
      const parsed = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (parsed) {
        const label = parsed[1]!;
        const href = parsed[2]!;
        if (href.startsWith("/") && !href.startsWith("//")) {
          nodes.push(
            <Link
              key={`lk-${keyIdx++}`}
              href={href}
              className="font-medium text-[#a83823] underline underline-offset-2 hover:text-[#161311]"
            >
              {label}
            </Link>
          );
        } else if (href.startsWith("mailto:") || href.startsWith("https://") || href.startsWith("http://")) {
          nodes.push(
            <a
              key={`ext-${keyIdx++}`}
              href={href}
              target={href.startsWith("mailto:") ? undefined : "_blank"}
              rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
              className="break-all font-medium text-[#a83823] underline underline-offset-2 hover:text-[#161311]"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(label);
        }
      }
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-medium text-[#161311]">
          {token.slice(2, -2)}
        </strong>
      );
    } else {
      nodes.push(
        <a
          key={`em-${keyIdx++}`}
          href={`mailto:${SUPPORT_EMAIL}`}
          className="break-all font-medium text-[#a83823] underline underline-offset-2 hover:text-[#161311]"
        >
          {token}
        </a>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function RichMessageBody({ content, isUser }: { content: string; isUser: boolean }) {
  if (isUser) {
    return <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{content}</p>;
  }
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5 text-[13px] font-light leading-relaxed text-[#2b241d]">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const isBullet = trimmed.startsWith("- ") || trimmed.startsWith("* ");
        if (isBullet) {
          return (
            <div key={i} className="flex gap-2 pl-0.5">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#8e6e3f]" />
              <p className="min-w-0 flex-1 break-words">
                {renderSafeInlineMarkdown(trimmed.slice(2))}
              </p>
            </div>
          );
        }
        return (
          <p key={i} className="break-words">
            {renderSafeInlineMarkdown(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

export function StoreChatbot() {
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user?.id ?? null;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [restoredFromHistory, setRestoredFromHistory] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hidden = EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // Hydrate the signed-in user's last conversation (and clear on sign-out)
  useEffect(() => {
    if (isPending) return;
    if (!userId) {
      setMessages([WELCOME_MESSAGE]);
      setRestoredFromHistory(false);
      return;
    }

    let cancelled = false;
    fetch("/api/chat", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { messages: [] }))
      .then((data: { messages?: Array<{ id?: string; role?: string; content?: string }> }) => {
        if (cancelled) return;
        const saved = Array.isArray(data.messages)
          ? data.messages
              .filter(
                (m): m is { id?: string; role: "user" | "assistant"; content: string } =>
                  (m.role === "user" || m.role === "assistant") &&
                  typeof m.content === "string" &&
                  m.content.trim().length > 0
              )
              .map((m, idx) => ({
                id: m.id ?? `saved-${idx}`,
                role: m.role,
                content: m.content,
              }))
          : [];
        if (saved.length > 0) {
          setMessages(saved);
          setRestoredFromHistory(true);
        } else {
          setMessages([WELCOME_MESSAGE]);
          setRestoredFromHistory(false);
        }
      })
      .catch(() => {
        // Non-fatal: fall back to fresh welcome message
      });

    return () => {
      cancelled = true;
    };
  }, [userId, isPending]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (hidden) return null;

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || busy) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text.slice(0, 600),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setBusy(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== "welcome")
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string };
      const replyText =
        data.reply?.trim() ||
        `I'm temporarily unable to answer. Please email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}) for assistance.`;

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: replyText,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: `Connection interrupted. Please try again or email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}).`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleReset() {
    setMessages([WELCOME_MESSAGE]);
    setRestoredFromHistory(false);
    setInput("");
    if (userId) {
      void fetch("/api/chat", { method: "DELETE" }).catch(() => {});
    }
  }

  return (
    <>
      {/* Floating Concierge Launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open TRAMÉA Concierge chat"
          className="fixed bottom-5 right-5 z-40 inline-flex h-13 w-13 items-center justify-center rounded-full border border-[#d6c4a4]/60 bg-[#161311] text-[#fbf9f6] shadow-xl transition hover:scale-105 hover:border-[#a83823] hover:bg-[#a83823]"
        >
          <MessageCircle className="h-5 w-5" strokeWidth={1.6} />
          {restoredFromHistory && (
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border border-[#161311] bg-[#d6c4a4]"
            />
          )}
        </button>
      )}

      {/* Concierge Chat Panel */}
      {open && (
        <section
          role="dialog"
          aria-label="TRAMÉA Client Concierge chat"
          className="fixed inset-x-3 bottom-3 z-50 flex h-[min(560px,82vh)] flex-col overflow-hidden rounded-2xl border border-[#d6cec2] bg-[#fbf9f6] shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[385px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#2e2925] bg-[#161311] px-4 py-3.5 text-[#fbf9f6]">
            <div className="min-w-0">
              <p className="font-serif text-lg font-normal leading-tight tracking-[0.04em]">
                TRAMÉA Concierge
              </p>
              <p className="text-[10px] font-light uppercase tracking-[0.18em] text-[#d6c4a4]">
                AI Style &amp; Care Assistant
              </p>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset conversation"
                  title="New conversation"
                  className="rounded-full p-1.5 text-[#d6cec2] transition hover:bg-white/10 hover:text-[#fbf9f6]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="rounded-full p-1.5 text-[#d6cec2] transition hover:bg-white/10 hover:text-[#fbf9f6]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {restoredFromHistory && (
              <p className="text-center text-[10px] font-light uppercase tracking-[0.16em] text-[#786f66]">
                Welcome back — your last conversation
              </p>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 ${
                    msg.role === "user"
                      ? "bg-[#161311] text-[#fbf9f6]"
                      : "border border-[#e5ded3] bg-[#f1ede6]"
                  }`}
                >
                  <RichMessageBody content={msg.content} isUser={msg.role === "user"} />
                </div>
              </div>
            ))}

            {messages.length === 1 && !busy && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-full border border-[#d6cec2] bg-white px-3 py-1.5 text-[11px] font-normal text-[#2b241d] transition hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {busy && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#e5ded3] bg-[#f1ede6] px-4 py-3">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#8e6e3f]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#8e6e3f] [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#8e6e3f] [animation-delay:300ms]" />
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <div className="border-t border-[#e5ded3] bg-[#f7f4ef] px-3 py-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2 rounded-full border border-[#d6cec2] bg-white px-3.5 py-1.5 focus-within:border-[#161311]"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={600}
                placeholder="Ask about pieces, sizing, promos..."
                aria-label="Message TRAMÉA Concierge"
                className="min-w-0 flex-1 bg-transparent py-1 text-[13px] text-[#161311] placeholder:text-[#786f66] focus:outline-none focus-visible:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#161311] text-[#fbf9f6] transition hover:bg-[#a83823] disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </form>
            <p className="mt-1.5 text-center text-[10px] font-light text-[#786f66]">
              AI assistant · Direct help:{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="underline underline-offset-2 hover:text-[#161311]"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
          </div>
        </section>
      )}
    </>
  );
}
