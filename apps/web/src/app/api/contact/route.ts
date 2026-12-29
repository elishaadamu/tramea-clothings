import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { contactFormSchema } from "@tramea/validation";
import { getDefaultStore } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = contactFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please complete all fields." },
        { status: 422 }
      );
    }
    const store = await getDefaultStore();
    await db.notification.create({
      data: {
        storeId: store.id,
        channel: "CONTACT_INQUIRY",
        recipient: "shop.trameaclothings@gmail.com",
        subject: `Inquiry: ${parsed.data.subject}`,
        templateKey: "contact-form",
        status: "RECEIVED",
        metadata: {
          senderName: parsed.data.name,
          senderEmail: parsed.data.email,
          message: parsed.data.message,
        },
      },
    });
    return NextResponse.json(
      { ok: true, message: "Your message has been received by our Client Concierge." },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Could not send message right now." }, { status: 500 });
  }
}
