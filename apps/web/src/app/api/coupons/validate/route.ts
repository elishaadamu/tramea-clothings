import { NextResponse } from "next/server";
import { computeCouponDiscount } from "@/lib/orders";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { code?: string; subtotal?: string };
    if (!body.code || !body.subtotal) {
      return NextResponse.json({ error: "Code and subtotal required" }, { status: 422 });
    }
    const res = await computeCouponDiscount(body.code, body.subtotal);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 422 });
    }
    return NextResponse.json({ code: res.appliedCode, discount: res.discount });
  } catch {
    return NextResponse.json({ error: "Unable to validate promo code" }, { status: 500 });
  }
}
