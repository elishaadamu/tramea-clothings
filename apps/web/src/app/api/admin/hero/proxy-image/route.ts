import { NextResponse } from "next/server";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;

function isPrivateOrUnsafeHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "::"
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  if (host.includes(":")) {
    if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) return true;
  }
  return false;
}

/**
 * Authenticated same-origin image proxy so cross-origin supplier images (e.g. AliExpress CDN)
 * can be loaded into an HTML <canvas> for background removal without tainting the canvas.
 */
export async function GET(req: Request) {
  try {
    await requireAdminApi("products:write");
    const rawUrl = new URL(req.url).searchParams.get("url")?.trim();
    if (!rawUrl) {
      return NextResponse.json({ error: "Image URL is required" }, { status: 400 });
    }

    let target: URL;
    try {
      target = new URL(rawUrl);
    } catch {
      return NextResponse.json({ error: "Invalid image URL" }, { status: 400 });
    }

    if (target.protocol !== "https:" && target.protocol !== "http:") {
      return NextResponse.json({ error: "Only HTTP(S) image URLs are allowed" }, { status: 400 });
    }
    if (isPrivateOrUnsafeHost(target.hostname)) {
      return NextResponse.json({ error: "Image host is not allowed" }, { status: 403 });
    }

    const upstream = await fetch(target.toString(), {
      redirect: "manual",
      headers: {
        "User-Agent": "TRAMEA-HeroStudio/1.0",
        Accept: "image/*,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(12000),
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      return NextResponse.json(
        { error: "Image redirected unexpectedly; select another product image." },
        { status: 400 }
      );
    }

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Failed to fetch image (${upstream.status})` },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!contentType.startsWith("image/") || contentType === "image/svg+xml") {
      return NextResponse.json({ error: "Target URL did not return a raster image" }, { status: 415 });
    }

    const contentLength = Number(upstream.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BYTES) {
      return NextResponse.json({ error: "Image is too large (max 10 MB)" }, { status: 413 });
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.byteLength > MAX_BYTES) {
      return NextResponse.json({ error: "Image is too large (max 10 MB)" }, { status: 413 });
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Could not proxy image" }, { status: 502 });
  }
}
