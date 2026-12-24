import { NextResponse } from "next/server";
import { issueEmailOtp } from "@/lib/email-otp";
import { getSessionContext } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { email?: string };
    const session = await getSessionContext();
    const targetEmail = (body.email?.trim() || session?.email || "").toLowerCase();

    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 422 });
    }

    const result = await issueEmailOtp(targetEmail);
    if (result.status === "COOLDOWN") {
      return NextResponse.json(
        {
          error: `Please wait ${result.retryAfterSeconds ?? 45}s before requesting another code.`,
          retryAfterSeconds: result.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    if (result.status === "ALREADY_VERIFIED") {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }

    if (result.status === "FAILED") {
      return NextResponse.json(
        { error: "Unable to send verification email right now. Please try again shortly." },
        { status: 502 }
      );
    }

    // Non-enumerating response for NO_ACCOUNT
    return NextResponse.json({
      ok: true,
      sandboxMode: result.status === "LOGGED_SANDBOX",
    });
  } catch {
    return NextResponse.json({ error: "Could not send verification code." }, { status: 500 });
  }
}
