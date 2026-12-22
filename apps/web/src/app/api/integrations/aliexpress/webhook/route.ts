import { NextResponse } from "next/server";
import { createLogger } from "@tramea/shared";

const logger = createLogger("aliexpress-webhook");

/**
 * Dedicated AliExpress Open Platform Message Push (Webhook) receiver.
 * Responds immediately with HTTP 200 OK within AliExpress's 500ms requirement.
 * Signature verification and async order/message processing will be wired once
 * exact Push Service message types and signing spec are enabled on the app console.
 */
export async function GET() {
  return NextResponse.json(
    { success: true, code: 200, message: "success" },
    { status: 200 }
  );
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const messageType = (() => {
      try {
        const parsed = JSON.parse(rawBody) as { message_type?: unknown; msg_type?: unknown };
        return String(parsed.message_type ?? parsed.msg_type ?? "ping");
      } catch {
        return "raw";
      }
    })();

    // Log event metadata only — never log secrets or mutate orders before signature verification is enabled
    logger.info("AliExpress message push received", {
      messageType,
      bytes: rawBody.length,
    });
  } catch {
    // Still acknowledge cleanly so AliExpress verification probe succeeds
  }

  return NextResponse.json(
    { success: true, code: 200, message: "success" },
    { status: 200 }
  );
}
