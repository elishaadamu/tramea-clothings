import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { addressSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireSessionApi } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireSessionApi();
    const addresses = await db.address.findMany({
      where: { userId: session.userId },
      orderBy: [{ isDefaultShipping: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ addresses });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load addresses" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSessionApi();
    const body = await req.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid address" }, { status: 422 });
    }
    if (parsed.data.isDefaultShipping) {
      await db.address.updateMany({ where: { userId: session.userId }, data: { isDefaultShipping: false } });
    }
    const addr = await db.address.create({
      data: {
        userId: session.userId,
        label: parsed.data.label,
        recipientName: parsed.data.recipientName,
        phone: parsed.data.phone,
        line1: parsed.data.line1,
        line2: parsed.data.line2 || null,
        city: parsed.data.city,
        state: parsed.data.state,
        postalCode: parsed.data.postalCode || null,
        country: parsed.data.country,
        isDefaultShipping: parsed.data.isDefaultShipping,
        isDefaultBilling: parsed.data.isDefaultBilling,
      },
    });
    return NextResponse.json({ address: addr }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to save address" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireSessionApi();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Address ID required" }, { status: 422 });
    await db.address.deleteMany({ where: { id, userId: session.userId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to delete address" }, { status: 500 });
  }
}
