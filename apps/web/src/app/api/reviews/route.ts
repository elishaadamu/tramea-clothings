import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { reviewCreateSchema } from "@tramea/validation";
import { getSessionContext } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = reviewCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review submission" },
        { status: 422 }
      );
    }
    const session = await getSessionContext();
    const verifiedPurchase = session
      ? Boolean(
          await db.order.findFirst({
            where: {
              userId: session.userId,
              paymentStatus: "SUCCESS",
              items: { some: { productId: parsed.data.productId } },
            },
          })
        )
      : false;

    const review = await db.review.create({
      data: {
        productId: parsed.data.productId,
        userId: session?.userId ?? null,
        authorName: session?.name ?? parsed.data.authorName ?? "Verified Guest",
        rating: parsed.data.rating,
        title: parsed.data.title,
        body: parsed.data.body,
        verifiedPurchase,
        status: "APPROVED",
      },
    });
    return NextResponse.json({ review }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit review." }, { status: 500 });
  }
}
