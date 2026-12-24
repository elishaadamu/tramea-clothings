import { NextResponse } from "next/server";
import { verifyEmailOtp } from "@/lib/email-otp";
import { getSessionContext } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { email?: string; code?: string };
    const session = await getSessionContext();
    const targetEmail = (body.email?.trim() || session?.email || "").toLowerCase();
    const code = body.code ?? "";

    if (!targetEmail) {
      return NextResponse.json({ error: "Email address is required." }, { status: 422 });
    }

    const res = await verifyEmailOtp(targetEmail, code);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, verified: true });
  } catch {
    return NextResponse.json({ error: "Verification failed. Please try again." }, { status: 500 });
  }
}
