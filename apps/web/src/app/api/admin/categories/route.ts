import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { AppError, slugify } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { ensureCoreCategories } from "@/lib/core-categories";

export async function GET() {
  try {
    await requireAdminApi("products:read");
    const store = await getDefaultStore();
    await ensureCoreCategories(store.id);
    const categories = await db.category.findMany({
      where: { storeId: store.id },
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("products:write");
    const body = (await req.json()) as {
      name?: string;
      slug?: string;
      description?: string;
      imageUrl?: string;
      sortOrder?: number;
    };
    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Category name required" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const slug = slugify(body.slug?.trim() || body.name.trim());
    const created = await db.category.create({
      data: {
        storeId: store.id,
        name: body.name.trim(),
        slug,
        description: body.description?.trim() || null,
        imageUrl: body.imageUrl?.trim() || null,
        sortOrder: Number.isFinite(body.sortOrder) ? Number(body.sortOrder) : 10,
        isActive: true,
      },
      include: { _count: { select: { products: true } } },
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: created.id,
      after: { name: created.name, slug: created.slug },
    });
    return NextResponse.json({ category: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create category" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireAdminApi("products:write");
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      description?: string | null;
      imageUrl?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    };
    if (!body.id) return NextResponse.json({ error: "Category ID required" }, { status: 422 });
    const store = await getDefaultStore();
    const updated = await db.category.update({
      where: { id: body.id },
      data: {
        ...(body.name?.trim() ? { name: body.name.trim() } : {}),
        ...(body.description !== undefined ? { description: body.description?.trim() || null } : {}),
        ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl?.trim() || null } : {}),
        ...(typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)
          ? { sortOrder: Math.floor(body.sortOrder) }
          : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
      include: { _count: { select: { products: true } } },
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: updated.id,
      after: { name: updated.name, isActive: updated.isActive, imageUrl: updated.imageUrl },
    });
    return NextResponse.json({ category: updated });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}
