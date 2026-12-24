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

export async function PATCH(req: Request) {
  try {
    const session = await requireSessionApi();
    const body = (await req.json()) as {
      id?: string;
      label?: string;
      recipientName?: string;
      phone?: string;
      line1?: string;
      line2?: string | null;
      city?: string;
      state?: string;
      postalCode?: string | null;
      country?: string;
      isDefaultShipping?: boolean;
      isDefaultBilling?: boolean;
    };
    if (!body.id) return NextResponse.json({ error: "Address ID required" }, { status: 422 });

    const existing = await db.address.findFirst({
      where: { id: body.id, userId: session.userId },
    });
    if (!existing) return NextResponse.json({ error: "Address not found" }, { status: 404 });

    if (body.isDefaultShipping) {
      await db.address.updateMany({
        where: { userId: session.userId },
        data: { isDefaultShipping: false },
      });
    }
    if (body.isDefaultBilling) {
      await db.address.updateMany({
        where: { userId: session.userId },
        data: { isDefaultBilling: false },
      });
    }

    const updated = await db.address.update({
      where: { id: existing.id },
      data: {
        ...(body.label?.trim() ? { label: body.label.trim() } : {}),
        ...(body.recipientName?.trim() ? { recipientName: body.recipientName.trim() } : {}),
        ...(body.phone?.trim() ? { phone: body.phone.trim() } : {}),
        ...(body.line1?.trim() ? { line1: body.line1.trim() } : {}),
        ...(body.line2 !== undefined ? { line2: body.line2?.trim() || null } : {}),
        ...(body.city?.trim() ? { city: body.city.trim() } : {}),
        ...(body.state?.trim() ? { state: body.state.trim() } : {}),
        ...(body.postalCode !== undefined ? { postalCode: body.postalCode?.trim() || null } : {}),
        ...(body.country?.trim() ? { country: body.country.trim() } : {}),
        ...(typeof body.isDefaultShipping === "boolean"
          ? { isDefaultShipping: body.isDefaultShipping }
          : {}),
        ...(typeof body.isDefaultBilling === "boolean"
          ? { isDefaultBilling: body.isDefaultBilling }
          : {}),
      },
    });
    return NextResponse.json({ address: updated });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update address" }, { status: 500 });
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
