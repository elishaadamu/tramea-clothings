import { NextResponse } from "next/server";
import { emailSchema } from "@tramea/validation";
import { sendUnsubscribeLinkEmail } from "@/lib/newsletter-alerts";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { email?: string };
    const parsed = emailSchema.safeParse(body.email);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 422 });
    }
    const email = parsed.data.trim().toLowerCase();
    const res = await sendUnsubscribeLinkEmail(email);

    if (res.status === "FAILED") {
      return NextResponse.json(
        { error: "Unable to send the unsubscribe link right now. Please try again later." },
        { status: 502 }
      );
    }

    // Non-enumerating confirmation response
    return NextResponse.json({
      ok: true,
      sandboxMode: res.status === "LOGGED_SANDBOX",
      message:
        res.status === "LOGGED_SANDBOX"
          ? "If that email is subscribed, an unsubscribe link has been logged (SMTP sandbox mode)."
          : "If that email is subscribed, we sent a one-click unsubscribe link to your inbox.",
    });
  } catch {
    return NextResponse.json({ error: "Request failed." }, { status: 500 });
  }
}
