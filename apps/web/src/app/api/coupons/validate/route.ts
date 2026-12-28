import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { multiplyMoneyByInt } from "@tramea/shared";
import { computeCouponDiscount } from "@/lib/orders";
import { resolveCart } from "@/lib/cart";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { code?: string; subtotal?: string };
    if (!body.code || !body.subtotal) {
      return NextResponse.json({ error: "Code and subtotal required" }, { status: 422 });
    }

    // Resolve authoritative cart items so category-specific coupons validate accurately
    let cartLines: Array<{ categorySlug: string; lineTotal: string }> | undefined;
    const { cart } = await resolveCart(false);
    if (cart) {
      const items = await db.cartItem.findMany({
        where: { cartId: cart.id },
        include: {
          variant: {
            include: {
              product: { include: { category: { select: { slug: true } } } },
            },
          },
        },
      });
      if (items.length > 0) {
        cartLines = items.map((it) => ({
          categorySlug: it.variant.product.category.slug,
          lineTotal: multiplyMoneyByInt(it.variant.price.toString(), it.quantity),
        }));
      }
    }

    const res = await computeCouponDiscount(body.code, body.subtotal, cartLines);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 422 });
    }
    return NextResponse.json({
      code: res.appliedCode,
      discount: res.discount,
      categorySlug: res.categorySlug ?? null,
    });
  } catch {
    return NextResponse.json({ error: "Unable to validate promo code" }, { status: 500 });
  }
}
