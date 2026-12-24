import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { reviewCreateSchema } from "@tramea/validation";
import { getSessionContext } from "@/lib/auth";

const ELIGIBLE_ORDER_STATUSES = [
  "PAID",
  "PROCESSING",
  "SUPPLIER_ORDER_PENDING",
  "SUPPLIER_ORDER_FAILED",
  "FULFILLED",
  "SHIPPED",
  "IN_TRANSIT",
  "DELIVERED",
] as const;

export async function POST(req: Request) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json(
        { error: "Sign in with the account you used to purchase this piece to leave a review." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = reviewCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review submission" },
        { status: 422 }
      );
    }

    const verifiedOrder = await db.order.findFirst({
      where: {
        OR: [
          { userId: session.userId },
          { customerEmail: { equals: session.email, mode: "insensitive" } },
        ],
        AND: [
          {
            OR: [
              { paymentStatus: "SUCCESS" },
              { status: { in: [...ELIGIBLE_ORDER_STATUSES] } },
            ],
          },
          { status: { notIn: ["CANCELLED", "REFUNDED", "PENDING_PAYMENT"] } },
        ],
        items: { some: { productId: parsed.data.productId } },
      },
      select: { id: true },
    });

    if (!verifiedOrder) {
      return NextResponse.json(
        { error: "Only verified TRAMÉA buyers who purchased this piece can leave a review." },
        { status: 403 }
      );
    }

    const existing = await db.review.findFirst({
      where: {
        productId: parsed.data.productId,
        userId: session.userId,
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "You have already submitted a verified review for this piece." },
        { status: 409 }
      );
    }

    const review = await db.review.create({
      data: {
        productId: parsed.data.productId,
        userId: session.userId,
        authorName: session.name || parsed.data.authorName || "Verified Buyer",
        rating: parsed.data.rating,
        title: parsed.data.title,
        body: parsed.data.body,
        verifiedPurchase: true,
        status: "APPROVED",
      },
    });
    return NextResponse.json({ review }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit review." }, { status: 500 });
  }
}
