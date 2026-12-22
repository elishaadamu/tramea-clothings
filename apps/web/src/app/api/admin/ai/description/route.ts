import { NextResponse } from "next/server";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

interface GenerateDescriptionBody {
  title?: string;
  category?: string;
  existingDescription?: string;
  specifications?: Record<string, string>;
  variants?: string[];
}

interface GeminiGenerateContentResponse {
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

export async function POST(req: Request) {
  try {
    await requireAdminApi("products:write");

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Vercel Environment Variables (and redeploy) to enable AI descriptions.",
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as GenerateDescriptionBody;
    const title = body.title?.trim();
    if (!title || title.length < 2) {
      return NextResponse.json(
        { error: "Product title is required to generate a description." },
        { status: 422 }
      );
    }

    const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
    const specText = body.specifications
      ? Object.entries(body.specifications)
          .filter(([k, v]) => k && v && !k.toLowerCase().includes("source"))
          .slice(0, 10)
          .map(([k, v]) => `- ${k}: ${v}`)
          .join("\n")
      : "";
    const variantText =
      body.variants && body.variants.length > 0
        ? body.variants.slice(0, 14).join(", ")
        : "";

    const prompt = [
      "Write luxury editorial ecommerce copy for TRAMÉA (an international women's fashion house selling clothing, silk lingerie, virgin human hair extensions & wigs, and accessories).",
      "Return ONLY valid JSON with keys \"subtitle\" (max 10 words, refined and minimal) and \"description\" (2 concise paragraphs, 70-120 words total, plain text with a blank line between paragraphs, no markdown bullets, no emojis).",
      "Rules: Never mention AliExpress, dropshipping, suppliers, SKU numbers, or shipping times. Do not invent exact fabric percentages or donor claims unless listed below. Keep the tone elevated, architectural, and calm.",
      `Product Title: ${title}`,
      body.category ? `Category: ${body.category}` : "",
      variantText ? `Available Options: ${variantText}` : "",
      specText ? `Verified Specifications:\n${specText}` : "",
      body.existingDescription?.trim()
        ? `Raw Supplier Notes (rewrite and polish): ${body.existingDescription.trim().slice(0, 600)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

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
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          thinkingConfig: { thinkingLevel: "MINIMAL" },
          maxOutputTokens: 320,
          responseMimeType: "application/json",
        },
      }),
    });

    const data = (await geminiRes.json()) as GeminiGenerateContentResponse;
    if (!geminiRes.ok || data.error) {
      const upstreamMsg = data.error?.message ?? `Gemini API returned HTTP ${geminiRes.status}`;
      return NextResponse.json(
        { error: `AI generation failed (${model}): ${upstreamMsg}` },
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
        { error: "Gemini returned an empty response. Try again." },
        { status: 502 }
      );
    }

    let subtitle = "";
    let description = rawText;
    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
      const parsed = JSON.parse(cleaned) as { subtitle?: string; description?: string };
      if (typeof parsed.description === "string" && parsed.description.trim()) {
        description = parsed.description.trim();
      }
      if (typeof parsed.subtitle === "string" && parsed.subtitle.trim()) {
        subtitle = parsed.subtitle.trim();
      }
    } catch {
      // Fallback gracefully if the model returned plain prose instead of JSON
      description = rawText;
    }

    return NextResponse.json({
      description,
      subtitle,
      model,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate description." },
      { status: 500 }
    );
  }
}
