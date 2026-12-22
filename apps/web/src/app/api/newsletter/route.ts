import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { newsletterSchema } from "@tramea/validation";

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
    await db.newsletterSubscriber.upsert({
      where: { email: parsed.data.email.toLowerCase() },
      update: { source: parsed.data.source },
      create: { email: parsed.data.email.toLowerCase(), source: parsed.data.source },
    });
    return NextResponse.json({ ok: true, message: "Welcome to the TRAMÉA private list." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to subscribe right now." }, { status: 500 });
  }
}
