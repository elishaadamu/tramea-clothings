import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { updateCartItemSchema } from "@tramea/validation";
import { getHydratedCart, resolveCart } from "@/lib/cart";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const { itemId } = await context.params;
    const body = await req.json();
    const parsed = updateCartItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid quantity" },
        { status: 422 }
      );
    }
    const { cart } = await resolveCart(false);
    if (!cart) return NextResponse.json({ error: "Cart not found" }, { status: 404 });

    const item = await db.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
      include: { variant: { include: { inventory: true } } },
    });
    if (!item) return NextResponse.json({ error: "Cart item not found" }, { status: 404 });

    if (parsed.data.quantity === 0) {
      await db.cartItem.delete({ where: { id: item.id } });
    } else {
      const avail = item.variant.inventory?.localStock ?? 0;
      if (parsed.data.quantity > avail) {
        return NextResponse.json(
          { error: `Only ${avail} available for this option.` },
          { status: 409 }
        );
      }
      await db.cartItem.update({
        where: { id: item.id },
        data: { quantity: parsed.data.quantity },
      });
    }
    return NextResponse.json(await getHydratedCart());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update cart" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const { itemId } = await context.params;
    const { cart } = await resolveCart(false);
    if (!cart) return NextResponse.json({ error: "Cart not found" }, { status: 404 });
    await db.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
    return NextResponse.json(await getHydratedCart());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove item" },
      { status: 500 }
    );
  }
}
