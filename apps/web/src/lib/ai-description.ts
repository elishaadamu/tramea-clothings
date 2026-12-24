const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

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

export interface EditorialCopyInput {
  title: string;
  category?: string;
  existingDescription?: string;
  specifications?: Record<string, string>;
  variants?: string[];
}

export interface EditorialCopyResult {
  description: string;
  subtitle: string;
  model: string;
}

/**
 * Generates luxury TRAMÉA editorial subtitle + description via Gemini 3.5 Flash Lite.
 * Server-side only; never leaks GEMINI_API_KEY and never passes unsupported sampling params.
 */
export async function generateEditorialCopy(
  input: EditorialCopyInput
): Promise<EditorialCopyResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Vercel Environment Variables to enable AI descriptions."
    );
  }

  const title = input.title.trim();
  if (title.length < 2) {
    throw new Error("Product title is required to generate a description.");
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const specText = input.specifications
    ? Object.entries(input.specifications)
        .filter(
          ([k, v]) =>
            k &&
            v &&
            !/(source|origin|supplier)/i.test(k) &&
            !/mainland\s+china|aliexpress/i.test(v)
        )
        .slice(0, 10)
        .map(([k, v]) => `- ${k}: ${v}`)
        .join("\n")
    : "";
  const variantText =
    input.variants && input.variants.length > 0 ? input.variants.slice(0, 14).join(", ") : "";

  const prompt = [
    "Write luxury editorial ecommerce copy for TRAMÉA (an international women's fashion house selling clothing, silk lingerie, virgin human hair extensions & wigs, jewelry, and accessories).",
    'Return ONLY valid JSON with keys "subtitle" (max 10 words, refined and minimal) and "description" (2 concise paragraphs, 70-120 words total, plain text with a blank line between paragraphs, no markdown bullets, no emojis).',
    "Rules: Never mention AliExpress, dropshipping, suppliers, SKU numbers, Mainland China, origin countries, or shipping times. Do not invent exact fabric percentages or donor claims unless listed below. Keep the tone elevated, architectural, and calm.",
    `Product Title: ${title}`,
    input.category ? `Category: ${input.category}` : "",
    variantText ? `Available Options: ${variantText}` : "",
    specText ? `Verified Specifications:\n${specText}` : "",
    input.existingDescription?.trim()
      ? `Raw Product Notes (rewrite and polish): ${input.existingDescription.trim().slice(0, 600)}`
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
      contents: [{ role: "user", parts: [{ text: prompt }] }],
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
    throw new Error(`AI generation failed (${model}): ${upstreamMsg}`);
  }

  const rawText =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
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
    description = rawText;
  }

  return { description, subtitle, model };
}
