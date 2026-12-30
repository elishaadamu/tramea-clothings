import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { addToCartSchema } from "@tramea/validation";
import { CART_COOKIE_NAME, getHydratedCart, resolveCart } from "@/lib/cart";

export async function GET() {
  try {
    const cart = await getHydratedCart();
    return NextResponse.json(cart);
  } catch (err) {
    console.error("[GET /api/cart]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load cart" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = addToCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid cart item" },
        { status: 422 }
      );
    }

    const variant = await db.productVariant.findUnique({
      where: { id: parsed.data.variantId },
      include: { inventory: true, product: true },
    });
    if (!variant || !variant.isActive || variant.product.status !== "ACTIVE") {
      return NextResponse.json({ error: "Selected variant is unavailable." }, { status: 404 });
    }

    const available = variant.inventory?.localStock ?? 0;
    if (variant.availabilityStatus === "OUT_OF_STOCK" || available < 1) {
      return NextResponse.json({ error: "This variant is currently out of stock." }, { status: 409 });
    }

    const resolved = await resolveCart(true);
    if (!resolved.cart) {
      return NextResponse.json({ error: "Could not initialize cart." }, { status: 500 });
    }

    const existing = await db.cartItem.findUnique({
      where: { cartId_variantId: { cartId: resolved.cart.id, variantId: variant.id } },
    });
    const nextQty = (existing?.quantity ?? 0) + parsed.data.quantity;
    if (nextQty > available) {
      return NextResponse.json(
        { error: `Only ${available} unit${available === 1 ? "" : "s"} currently available for this option.` },
        { status: 409 }
      );
    }

    await db.cartItem.upsert({
      where: { cartId_variantId: { cartId: resolved.cart.id, variantId: variant.id } },
      update: { quantity: nextQty },
      create: { cartId: resolved.cart.id, variantId: variant.id, quantity: parsed.data.quantity },
    });

    const cart = await getHydratedCart();
    const res = NextResponse.json(cart, { status: 201 });
    if ("newCookieToken" in resolved && resolved.newCookieToken) {
      res.cookies.set(CART_COOKIE_NAME, resolved.newCookieToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (err) {
    console.error("[POST /api/cart]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add item to cart" },
      { status: 500 }
    );
  }
}
