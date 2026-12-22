import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { importProductUrlSchema } from "@tramea/validation";
import { AppError, slugify } from "@tramea/shared";
import { calculateSellingPrice, decryptCredentialPayload, supplierRegistry, type SupplierProvider } from "@tramea/supplier-core";
import { AliExpressProvider } from "@tramea/supplier-aliexpress";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { ensureSuppliersRegistered } from "@/lib/suppliers";

async function resolveProviderForSupplier(
  storeId: string,
  adapterKey: string
): Promise<SupplierProvider> {
  if (adapterKey === "aliexpress") {
    const rec = await db.integrationCredential.findUnique({
      where: {
        storeId_providerKey_environment: {
          storeId,
          providerKey: "aliexpress",
          environment: "SANDBOX",
        },
      },
    });
    const decrypted = rec
      ? decryptCredentialPayload({
          encryptedPayload: rec.encryptedPayload,
          iv: rec.iv,
          authTag: rec.authTag,
        })
      : {};
    return new AliExpressProvider(decrypted);
  }
  return supplierRegistry.get(adapterKey);
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("suppliers:manage");
    ensureSuppliersRegistered();
    const body = (await req.json()) as {
      mode?: "preview" | "stage" | "publish" | "search";
      supplierId?: string;
      sourceUrl?: string;
      query?: string;
      supplierProductId?: string;
      title?: string;
      description?: string;
      categorySlug?: string;
      retailPrice?: string;
      publishNow?: boolean;
    };

    const store = await getDefaultStore();

    // Search selected supplier catalogue (Mock OR live AliExpress)
    if (body.mode === "search") {
      const selectedSupplier = body.supplierId
        ? await db.supplier.findUnique({ where: { id: body.supplierId } })
        : await db.supplier.findFirst({ where: { adapterKey: "mock" } });
      const adapterKey = selectedSupplier?.adapterKey ?? "mock";
      const provider = await resolveProviderForSupplier(store.id, adapterKey);
      const results = await provider.searchProducts(body.query ?? "", { limit: 16 });
      return NextResponse.json({ results, isDemo: provider.isDemo, adapterKey });
    }

    // Publish or Draft-Create a staged SupplierProduct into the storefront catalog
    if (body.mode === "publish" && body.supplierProductId) {
      const sp = await db.supplierProduct.findUnique({
        where: { id: body.supplierProductId },
        include: { supplier: true, variants: true },
      });
      if (!sp) return NextResponse.json({ error: "Staged supplier product not found" }, { status: 404 });

      const category = await db.category.findFirst({
        where: { storeId: store.id, slug: body.categorySlug ?? sp.categoryHint ?? "womens-clothing" },
      });
      const fallbackCat = category ?? (await db.category.findFirst({ where: { storeId: store.id } }));
      if (!fallbackCat) return NextResponse.json({ error: "No store category exists" }, { status: 400 });

      const title = body.title?.trim() || sp.title.replace(/^\[DEMO\]\s*/i, "");
      const description = body.description?.trim() || sp.description;
      const rule = await db.pricingRule.findFirst({
        where: { storeId: store.id, scope: "GLOBAL", isActive: true },
      });
      const pricing = calculateSellingPrice(sp.baseCost.toString(), sp.shippingCost.toString(), {
        markupType: rule?.markupType ?? "PERCENTAGE",
        markupValue: rule?.markupValue.toString() ?? "140.00",
        includeShipping: rule?.includeShipping ?? true,
        currencyConversionRate: rule?.currencyConversionRate.toString() ?? "1.00",
        paymentFeePercent: rule?.paymentFeePercent.toString() ?? "2.90",
        paymentFeeFixed: rule?.paymentFeeFixed.toString() ?? "0.30",
        minProfitAmount: rule?.minProfitAmount.toString() ?? "12.00",
        roundingRule: rule?.roundingRule ?? "END_99",
      });
      const finalPrice = body.retailPrice?.trim() || pricing.roundedSellingPrice;
      const uniqueSuffix = Date.now().toString(36).toUpperCase().slice(-4);
      const storeSku = `TRM-IMP-${uniqueSuffix}`;
      const slug = `${slugify(title)}-${uniqueSuffix.toLowerCase()}`;

      const product = await db.product.create({
        data: {
          storeId: store.id,
          categoryId: fallbackCat.id,
          sku: storeSku,
          slug,
          title,
          subtitle: sp.subtitle,
          description,
          specifications: sp.specifications as object,
          status: body.publishNow ? "ACTIVE" : "DRAFT",
          isNewArrival: true,
          basePrice: finalPrice,
          baseCurrency: "USD",
          isDemo: sp.supplier.isDemo,
        },
      });

      const imgs = Array.isArray(sp.images) ? (sp.images as string[]) : ["/images/cl-satin-midi.jpg"];
      await db.productImage.createMany({
        data: imgs.map((url, idx) => ({
          productId: product.id,
          url,
          altText: `${title} image ${idx + 1}`,
          sortOrder: idx,
          isPrimary: idx === 0,
        })),
      });

      for (const sv of sp.variants) {
        const attrs = sv.attributes as { size?: string; color?: string; colorHex?: string; length?: string };
        const label = `${attrs.color ?? "Default"} / ${attrs.length ?? attrs.size ?? "Standard"}`;
        const varSku = `${storeSku}-${sv.sku.slice(-6)}`;
        const variant = await db.productVariant.create({
          data: {
            productId: product.id,
            sku: varSku,
            title: label,
            size: attrs.size ?? null,
            color: attrs.color ?? null,
            colorHex: attrs.colorHex ?? null,
            length: attrs.length ?? null,
            price: finalPrice,
            currency: "USD",
            availabilityStatus: sv.stockQuantity > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          },
        });
        await db.inventory.create({
          data: { variantId: variant.id, localStock: sv.stockQuantity, supplierStock: sv.stockQuantity, lastSyncedAt: new Date() },
        });
        await db.productMapping.create({
          data: {
            storeVariantId: variant.id,
            supplierVariantId: sv.id,
            supplierId: sp.supplierId,
            isPrimary: true,
            mappingStatus: "MAPPED",
            verifiedBy: session.userId,
            verifiedAt: new Date(),
          },
        });
      }

      await db.supplierProduct.update({
        where: { id: sp.id },
        data: {
          importStatus: body.publishNow ? "PUBLISHED" : "DRAFT_CREATED",
          importedProductId: product.id,
        },
      });

      await logAuditEvent({
        storeId: store.id,
        actorId: session.userId,
        actorEmail: session.email,
        action: body.publishNow ? "SUPPLIER_PRODUCT_PUBLISHED" : "SUPPLIER_PRODUCT_DRAFTED",
        entityType: "Product",
        entityId: product.id,
        after: { sourceId: sp.externalProductId, price: finalPrice },
      });

      return NextResponse.json({ product, pricing }, { status: 201 });
    }

    // Preview / Stage URL import
    const parsed = importProductUrlSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid import URL" }, { status: 422 });
    }
    const supplier = await db.supplier.findUnique({ where: { id: parsed.data.supplierId } });
    if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

    const provider = await resolveProviderForSupplier(store.id, supplier.adapterKey);
    const catalogItem = await provider.getProduct(parsed.data.sourceUrl);

    if (body.mode === "preview") {
      return NextResponse.json({ preview: catalogItem, isDemo: provider.isDemo });
    }

    // Stage into SupplierProduct
    const staged = await db.supplierProduct.upsert({
      where: {
        supplierId_externalProductId: {
          supplierId: supplier.id,
          externalProductId: catalogItem.externalProductId,
        },
      },
      update: {
        title: catalogItem.title,
        description: catalogItem.description,
        baseCost: catalogItem.baseCost,
        shippingCost: catalogItem.shippingCost,
        lastSyncedAt: new Date(),
      },
      create: {
        supplierId: supplier.id,
        externalProductId: catalogItem.externalProductId,
        sourceUrl: catalogItem.sourceUrl,
        title: catalogItem.title,
        subtitle: catalogItem.subtitle,
        description: catalogItem.description,
        categoryHint: catalogItem.categoryHint,
        images: catalogItem.images,
        specifications: catalogItem.specifications,
        rawPayload: { adapter: supplier.adapterKey, isDemo: provider.isDemo },
        currency: catalogItem.currency,
        baseCost: catalogItem.baseCost,
        shippingCost: catalogItem.shippingCost,
        importStatus: "STAGED",
        lastSyncedAt: new Date(),
      },
    });

    for (const v of catalogItem.variants) {
      await db.supplierVariant.upsert({
        where: {
          supplierProductId_externalVariantId: {
            supplierProductId: staged.id,
            externalVariantId: v.externalVariantId,
          },
        },
        update: { stockQuantity: v.stockQuantity, costPrice: v.costPrice, lastSyncedAt: new Date() },
        create: {
          supplierProductId: staged.id,
          externalVariantId: v.externalVariantId,
          sku: v.sku,
          attributes: v.attributes,
          costPrice: v.costPrice,
          shippingCost: v.shippingCost,
          currency: v.currency,
          stockQuantity: v.stockQuantity,
          isAvailable: v.isAvailable,
          lastSyncedAt: new Date(),
        },
      });
    }

    return NextResponse.json({ staged, isDemo: provider.isDemo }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Product import failed" },
      { status: 500 }
    );
  }
}
