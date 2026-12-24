import { NextResponse } from "next/server";
import { getHeroBannerImageData } from "@/lib/hero-banner-server";
import { isValidProcessedImageDataUrl } from "@/lib/hero-banner";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { dataUrl } = await getHeroBannerImageData();
    if (!isValidProcessedImageDataUrl(dataUrl)) {
      return new NextResponse("Not found", { status: 404 });
    }

    const match = dataUrl.match(/^data:(image\/(?:png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match?.[1] || !match[2]) {
      return new NextResponse("Invalid image data", { status: 500 });
    }

    const buffer = Buffer.from(match[2], "base64");
    const hasVersion = new URL(req.url).searchParams.has("v");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": match[1],
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": hasVersion
          ? "public, max-age=31536000, immutable"
          : "public, max-age=60",
      },
    });
  } catch {
    return new NextResponse("Failed to load hero image", { status: 500 });
  }
}
