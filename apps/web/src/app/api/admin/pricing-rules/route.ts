import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { pricingRuleSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { calculateSellingPrice, calculateTieredSellingPrice, DEFAULT_PROFIT_TIERS } from "@tramea/supplier-core";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await requireAdminApi("pricing:manage");
    const rules = await db.pricingRule.findMany({ orderBy: [{ priority: "desc" }, { createdAt: "desc" }] });
    return NextResponse.json({ rules, tieredSchedule: DEFAULT_PROFIT_TIERS });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load pricing rules" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("pricing:manage");
    const body = (await req.json()) as { mode?: "simulate" | "simulate-tiered"; cost?: string; shipping?: string; roundingRule?: string } & Record<string, unknown>;

    if (body.mode === "simulate-tiered") {
      const breakdown = calculateTieredSellingPrice(
        String(body.cost ?? "10.00"),
        String(body.shipping ?? "0.00"),
        {
          includeShipping: true,
          roundingRule: (body.roundingRule as "END_99" | "END_95" | "WHOLE" | "NEAREST_5" | "NONE") ?? "END_99",
        }
      );
      return NextResponse.json({ breakdown });
    }

    if (body.mode === "simulate") {
      const parsed = pricingRuleSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid rule" }, { status: 422 });
      }
      const breakdown = calculateSellingPrice(
        String(body.cost ?? "30.00"),
        String(body.shipping ?? "6.50"),
        parsed.data
      );
      return NextResponse.json({ breakdown });
    }

    const parsed = pricingRuleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid pricing rule" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const rule = await db.pricingRule.create({
      data: {
        storeId: store.id,
        name: parsed.data.name,
        scope: parsed.data.scope,
        scopeId: parsed.data.scopeId || null,
        markupType: parsed.data.markupType,
        markupValue: parsed.data.markupValue,
        includeShipping: parsed.data.includeShipping,
        currencyConversionRate: parsed.data.currencyConversionRate,
        paymentFeePercent: parsed.data.paymentFeePercent,
        paymentFeeFixed: parsed.data.paymentFeeFixed,
        minProfitAmount: parsed.data.minProfitAmount,
        roundingRule: parsed.data.roundingRule,
        priority: parsed.data.priority,
        isActive: parsed.data.isActive,
      },
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "PRICING_RULE_CREATED",
      entityType: "PricingRule",
      entityId: rule.id,
      after: { name: rule.name, scope: rule.scope, markupValue: rule.markupValue.toString() },
    });
    return NextResponse.json({ rule }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to save pricing rule" }, { status: 500 });
  }
}
