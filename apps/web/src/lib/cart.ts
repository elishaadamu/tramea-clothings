import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@tramea/database";
import { addMoney, multiplyMoneyByInt } from "@tramea/shared";
import { getSessionContext } from "./auth";

export const CART_COOKIE_NAME = "tramea_cart_token";

export async function getOrCreateCartToken(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(CART_COOKIE_NAME)?.value;
  if (existing) return existing;
  return crypto.randomBytes(24).toString("hex");
}

export async function resolveCart(createIfMissing = false) {
  const session = await getSessionContext();
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(CART_COOKIE_NAME)?.value;

  if (session) {
    const userCart = await db.cart.findFirst({ where: { userId: session.userId } });
    if (userCart) return { cart: userCart, guestToken, userId: session.userId };
    if (guestToken) {
      const guestCart = await db.cart.findUnique({ where: { guestToken } });
      if (guestCart && !guestCart.userId) {
        const adopted = await db.cart.update({
          where: { id: guestCart.id },
          data: { userId: session.userId },
        });
        return { cart: adopted, guestToken, userId: session.userId };
      }
    }
    if (createIfMissing) {
      const created = await db.cart.create({ data: { userId: session.userId } });
      return { cart: created, guestToken, userId: session.userId };
    }
    return { cart: null, guestToken, userId: session.userId };
  }

  if (guestToken) {
    const guestCart = await db.cart.findUnique({ where: { guestToken } });
    if (guestCart) return { cart: guestCart, guestToken, userId: null };
  }

  if (createIfMissing) {
    const token = guestToken ?? crypto.randomBytes(24).toString("hex");
    const created = await db.cart.create({ data: { guestToken: token } });
    return { cart: created, guestToken: token, userId: null, newCookieToken: token };
  }

  return { cart: null, guestToken, userId: null };
}

export async function getHydratedCart() {
  const { cart } = await resolveCart(false);
  if (!cart) {
    return { id: null, items: [], itemCount: 0, subtotal: "0.00", currency: "USD" };
  }
  const rows = await db.cartItem.findMany({
    where: { cartId: cart.id },
    orderBy: { createdAt: "asc" },
    include: {
      variant: {
        include: {
          inventory: true,
          product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: true } },
        },
      },
    },
  });

  let subtotal = "0.00";
  let itemCount = 0;

  const items = rows.map((r) => {
    const unitPrice = r.variant.price.toString();
    const lineTotal = multiplyMoneyByInt(unitPrice, r.quantity);
    subtotal = addMoney(subtotal, lineTotal);
    itemCount += r.quantity;
    const stock = r.variant.inventory?.localStock ?? 0;
    return {
      id: r.id,
      variantId: r.variantId,
      productId: r.variant.productId,
      slug: r.variant.product.slug,
      title: r.variant.product.title,
      variantTitle: r.variant.title,
      sku: r.variant.sku,
      categoryName: r.variant.product.category.name,
      imageUrl: r.variant.product.images[0]?.url ?? "/images/cat-clothing.jpg",
      unitPrice,
      quantity: r.quantity,
      lineTotal,
      availableStock: stock,
      inStock: r.variant.availabilityStatus !== "OUT_OF_STOCK" && stock > 0,
      currency: r.variant.currency,
    };
  });

  return {
    id: cart.id,
    items,
    itemCount,
    subtotal,
    currency: cart.currency,
  };
}
