import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { newsletterSchema } from "@tramea/validation";
import { getSessionContext } from "@/lib/auth";
import {
  sendNewsletterWelcomeEmail,
  verifyUnsubscribeSignature,
} from "@/lib/newsletter-alerts";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ signedIn: false, subscribed: false });
    }
    const existing = await db.newsletterSubscriber.findUnique({
      where: { email: session.email.toLowerCase() },
      select: { id: true, source: true, subscribedAt: true },
    });
    return NextResponse.json({
      signedIn: true,
      email: session.email,
      subscribed: Boolean(existing),
      subscribedAt: existing?.subscribedAt ?? null,
    });
  } catch {
    return NextResponse.json({ error: "Unable to check subscription status." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = newsletterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid email address" },
        { status: 422 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.newsletterSubscriber.findUnique({
      where: { email },
      select: { id: true },
    });

    await db.newsletterSubscriber.upsert({
      where: { email },
      update: { source: parsed.data.source },
      create: { email, source: parsed.data.source },
    });

    // Always send a welcome email when newly joining (and on re-subscribe after unsubscribing).
    // Awaited so serverless runtimes never freeze the SMTP send prematurely.
    let emailStatus: "SENT" | "LOGGED_SANDBOX" | "FAILED" | "ALREADY_SUBSCRIBED" =
      "ALREADY_SUBSCRIBED";

    if (!existing) {
      const sendRes = await sendNewsletterWelcomeEmail(email);
      emailStatus = sendRes.status;
    }

    const message =
      emailStatus === "SENT"
        ? `You're subscribed! A confirmation email has been sent to ${email}.`
        : emailStatus === "LOGGED_SANDBOX"
        ? "You're subscribed! (Confirmation email logged in sandbox mode — enable SMTP in Vercel to deliver to inboxes.)"
        : emailStatus === "FAILED"
        ? "You're subscribed, though the confirmation email could not be delivered right now."
        : "You're already subscribed to TRAMÉA updates.";

    return NextResponse.json(
      { ok: true, subscribed: true, emailStatus, message },
      { status: existing ? 200 : 201 }
    );
  } catch {
    return NextResponse.json({ error: "Unable to subscribe right now." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { email?: string; sig?: string };
    const session = await getSessionContext();

    if (body.email && body.sig) {
      const normalized = body.email.trim().toLowerCase();
      if (!verifyUnsubscribeSignature(normalized, body.sig)) {
        return NextResponse.json({ error: "Invalid unsubscribe signature." }, { status: 400 });
      }
      await db.newsletterSubscriber.deleteMany({ where: { email: normalized } });
      return NextResponse.json({ ok: true, subscribed: false });
    }

    if (!session) {
      return NextResponse.json({ error: "Sign in or use your email unsubscribe link." }, { status: 401 });
    }

    await db.newsletterSubscriber.deleteMany({
      where: { email: session.email.toLowerCase() },
    });
    return NextResponse.json({
      ok: true,
      subscribed: false,
      message: "You have been unsubscribed from TRAMÉA newsletter alerts.",
    });
  } catch {
    return NextResponse.json({ error: "Unable to unsubscribe right now." }, { status: 500 });
  }
}
