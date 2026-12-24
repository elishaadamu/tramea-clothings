import { NextResponse } from "next/server";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Optional server-side AI background removal via remove.bg when REMOVE_BG_API_KEY is configured.
 * When unset, returns 200 { configured: false } so the Hero Studio runs free in-browser AI cutout.
 */
export async function GET() {
  try {
    await requireAdminApi("products:write");
    return NextResponse.json({
      configured: Boolean(process.env.REMOVE_BG_API_KEY?.trim()),
      provider: process.env.REMOVE_BG_API_KEY?.trim() ? "remove.bg" : "browser-onnx",
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAdminApi("products:write");
    const apiKey = process.env.REMOVE_BG_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { configured: false, error: "REMOVE_BG_API_KEY is not configured; using in-browser AI cutout." },
        { status: 200 }
      );
    }

    const body = (await req.json()) as { imageUrl?: string; imageBase64?: string };
    const form = new FormData();
    form.append("size", "auto");
    form.append("format", "png");

    if (body.imageBase64?.startsWith("data:image/")) {
      const base64 = body.imageBase64.split(",")[1] ?? "";
      form.append("image_file_b64", base64);
    } else if (body.imageUrl && /^https?:\/\//i.test(body.imageUrl)) {
      form.append("image_url", body.imageUrl);
    } else {
      return NextResponse.json({ error: "Provide imageUrl or imageBase64." }, { status: 422 });
    }

    const upstream = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: { "X-Api-Key": apiKey },
      body: form,
      signal: AbortSignal.timeout(25000),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => "");
      return NextResponse.json(
        { error: `remove.bg returned HTTP ${upstream.status}: ${errText.slice(0, 180)}` },
        { status: 502 }
      );
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    return NextResponse.json({
      configured: true,
      dataUrl: `data:image/png;base64,${buf.toString("base64")}`,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cloud background removal failed" },
      { status: 502 }
    );
  }
}
