import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { profileUpdateSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireSessionApi } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireSessionApi();
    const user = await db.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        emailVerified: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ user, roles: session.roles });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireSessionApi();
    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid profile" }, { status: 422 });
    }
    const updated = await db.user.update({
      where: { id: session.userId },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        ...(parsed.data.image !== undefined
          ? { image: parsed.data.image && parsed.data.image.trim() ? parsed.data.image.trim() : null }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        emailVerified: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ user: updated });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
