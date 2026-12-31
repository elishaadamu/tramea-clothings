import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { importProductUrlSchema } from "@tramea/validation";
import { AppError, slugify } from "@tramea/shared";
import {
  calculateTieredSellingPrice,
  supplierRegistry,
  type PricingRuleInput,
  type SupplierProvider,
} from "@tramea/supplier-core";
import { AliExpressProvider } from "@tramea/supplier-aliexpress";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { ensureSuppliersRegistered } from "@/lib/suppliers";
import { resolveColorHex } from "@/lib/color-swatches";
import {
  sanitizeCustomerDescription,
  sanitizeCustomerSpecs,
  sanitizeCustomerSubtitle,
} from "@/lib/customer-copy";
import { safeDecryptCredentials } from "@/lib/integrations";
import { inferSizeGuideType, type SizeGuideType } from "@/lib/size-guide";
import { ensureCoreCategories } from "@/lib/core-categories";
import { notifySubscribersOfNewProduct } from "@/lib/newsletter-alerts";
import { extractVideosFromRawPayload, saveProductVideos } from "@/lib/product-videos";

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
    const decrypted = safeDecryptCredentials(rec);
    return new AliExpressProvider(decrypted);
  }
  return supplierRegistry.get(adapterKey);
}

async function resolvePricingRuleConfig(
  storeId: string,
  categorySlug?: string | null
): Promise<{ ruleName: string; config: PricingRuleInput }> {
  const category = categorySlug
    ? await db.category.findFirst({ where: { storeId, slug: categorySlug } })
    : null;

  const categoryRule = category
    ? await db.pricingRule.findFirst({
        where: { storeId, scope: "CATEGORY", scopeId: category.id, isActive: true },
        orderBy: { priority: "desc" },
      })
    : null;

  const rule =
    categoryRule ??
    (await db.pricingRule.findFirst({
      where: { storeId, scope: "GLOBAL", isActive: true },
      orderBy: { priority: "desc" },
    }));

  return {
    ruleName: rule?.name ?? "Default 140% Markup",
    config: {
      markupType: rule?.markupType ?? "PERCENTAGE",
      markupValue: rule?.markupValue.toString() ?? "140.00",
      includeShipping: rule?.includeShipping ?? true,
      currencyConversionRate: rule?.currencyConversionRate.toString() ?? "1.00",
      paymentFeePercent: rule?.paymentFeePercent.toString() ?? "2.90",
      paymentFeeFixed: rule?.paymentFeeFixed.toString() ?? "0.30",
      minProfitAmount: rule?.minProfitAmount.toString() ?? "12.00",
      roundingRule: rule?.roundingRule ?? "END_99",
    },
  };
}

function normalizePriceString(raw: string | undefined, fallback: string): string {
  const cleaned = String(raw ?? "").replace(/[^0-9.]/g, "");
  const num = Number(cleaned);
  if (!cleaned || !Number.isFinite(num) || num <= 0) return fallback;
  return num.toFixed(2);
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("suppliers:manage");
    ensureSuppliersRegistered();
    const body = (await req.json()) as {
      mode?: "preview" | "stage" | "publish" | "search" | "hot" | "quick-import";
      supplierId?: string;
      sourceUrl?: string;
      query?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      feedName?: string;
      sort?: "volumeDesc" | "priceAsc" | "priceDesc" | "discountDesc";
      supplierProductId?: string;
      title?: string;
      description?: string;
      categorySlug?: string;
      sizeGuideType?: SizeGuideType;
      retailPrice?: string;
      variantPrices?: Record<string, string>;
      isFeatured?: boolean;
      isBestseller?: boolean;
      isNewArrival?: boolean;
      publishNow?: boolean;
    };

    const store = await getDefaultStore();

    // Hot Sales / Bestsellers feed (`aliexpress.ds.recommend.feed.get` for AliExpress, mock catalog for Demo)
    if (body.mode === "hot") {
      const selectedSupplier = body.supplierId
        ? await db.supplier.findUnique({ where: { id: body.supplierId } })
        : await db.supplier.findFirst({ where: { adapterKey: "aliexpress" } });
      const adapterKey = selectedSupplier?.adapterKey ?? "mock";
      const provider = await resolveProviderForSupplier(store.id, adapterKey);
      const page = Math.max(1, Math.min(50, Math.floor(Number(body.page ?? 1) || 1)));
      const limit = Math.min(50, Math.max(1, Math.floor(Number(body.limit ?? 40) || 40)));
      if (provider instanceof AliExpressProvider) {
        const meta = await provider.getRecommendFeedWithMeta({
          feedName: body.feedName,
          sort: body.sort ?? "volumeDesc",
          page,
          limit,
        });
        return NextResponse.json({
          results: meta.products,
          isDemo: false,
          adapterKey,
          feedName: meta.feedName,
          page: meta.page,
          pageSize: meta.pageSize,
          hasMore: meta.hasMore,
          availableFeeds: meta.availableFeeds,
          rawSnippet: meta.rawSnippet,
        });
      }
      const results = await provider.searchProducts(body.query ?? "", { limit });
      return NextResponse.json({
        results,
        isDemo: provider.isDemo,
        adapterKey,
        feedName: "DEMO catalog",
        page: 1,
        pageSize: limit,
        hasMore: false,
      });
    }

    // Search selected supplier catalogue (Mock OR live AliExpress)
    if (body.mode === "search") {
      const selectedSupplier = body.supplierId
        ? await db.supplier.findUnique({ where: { id: body.supplierId } })
        : await db.supplier.findFirst({ where: { adapterKey: "mock" } });
      const adapterKey = selectedSupplier?.adapterKey ?? "mock";
      const provider = await resolveProviderForSupplier(store.id, adapterKey);
      const page = Math.max(1, Math.min(50, Math.floor(Number(body.page ?? 1) || 1)));
      const limit = Math.min(50, Math.max(1, Math.floor(Number(body.limit ?? 40) || 40)));

      if (provider instanceof AliExpressProvider) {
        const meta = await provider.searchProductsWithMeta(body.query ?? "", {
          page,
          limit,
          sortBy: body.sortBy,
        });
        return NextResponse.json({
          results: meta.products,
          totalCount: meta.totalCount,
          page: meta.page,
          pageSize: meta.pageSize,
          hasMore: meta.hasMore,
          isDemo: false,
          adapterKey,
          debug: {
            querySent: meta.querySent,
            sortSent: meta.sortSent,
            rawKeys: meta.rawKeys,
            rawSnippet: meta.rawSnippet,
            firstId: meta.products[0]?.externalProductId ?? null,
          },
        });
      }

      const results = await provider.searchProducts(body.query ?? "", { limit });
      return NextResponse.json({
        results,
        totalCount: results.length,
        page: 1,
        pageSize: limit,
        hasMore: false,
        isDemo: provider.isDemo,
        adapterKey,
      });
    }

    // Publish or Draft-Create a staged SupplierProduct into the storefront catalog
    if (body.mode === "publish" && body.supplierProductId) {
      await ensureCoreCategories(store.id);
      const sp = await db.supplierProduct.findUnique({
        where: { id: body.supplierProductId },
        include: { supplier: true, variants: true },
      });
      if (!sp) return NextResponse.json({ error: "Staged supplier product not found" }, { status: 404 });

      const targetCategorySlug = body.categorySlug ?? sp.categoryHint ?? "womens-clothing";
      const category = await db.category.findFirst({
        where: { storeId: store.id, slug: targetCategorySlug },
      });
      const fallbackCat = category ?? (await db.category.findFirst({ where: { storeId: store.id } }));
      if (!fallbackCat) return NextResponse.json({ error: "No store category exists" }, { status: 400 });

      const title = body.title?.trim() || sp.title.replace(/^\[DEMO\]\s*/i, "");
      const description = sanitizeCustomerDescription(body.description?.trim() || sp.description);
      const cleanSubtitle = sanitizeCustomerSubtitle(sp.subtitle);
      const cleanSpecs = sanitizeCustomerSpecs(sp.specifications as Record<string, string>);
      const { config: ruleConfig } = await resolvePricingRuleConfig(store.id, fallbackCat.slug);

      const basePricing = calculateTieredSellingPrice(
        sp.baseCost.toString(),
        sp.shippingCost.toString(),
        {
          includeShipping: ruleConfig.includeShipping,
          currencyConversionRate: ruleConfig.currencyConversionRate,
          paymentFeePercent: ruleConfig.paymentFeePercent,
          paymentFeeFixed: ruleConfig.paymentFeeFixed,
          roundingRule: ruleConfig.roundingRule,
        }
      );

      // Determine whether variants actually have different supplier costs (e.g. 14" vs 24" wigs)
      const uniqueCosts = new Set(
        sp.variants.map((sv) => `${sv.costPrice.toString()}:${sv.shippingCost.toString()}`)
      );
      const hasVariableSupplierPricing = uniqueCosts.size > 1;

      const resolvedVariantPrices = new Map<string, string>();
      for (const sv of sp.variants) {
        const override =
          body.variantPrices?.[sv.externalVariantId] ?? body.variantPrices?.[sv.id];
        if (override && override.trim()) {
          resolvedVariantPrices.set(
            sv.id,
            normalizePriceString(override, basePricing.roundedSellingPrice)
          );
        } else if (hasVariableSupplierPricing || !body.retailPrice?.trim()) {
          const vp = calculateTieredSellingPrice(
            sv.costPrice.toString(),
            sv.shippingCost.toString(),
            {
              includeShipping: ruleConfig.includeShipping,
              currencyConversionRate: ruleConfig.currencyConversionRate,
              paymentFeePercent: ruleConfig.paymentFeePercent,
              paymentFeeFixed: ruleConfig.paymentFeeFixed,
              roundingRule: ruleConfig.roundingRule,
            }
          );
          resolvedVariantPrices.set(sv.id, vp.roundedSellingPrice);
        } else {
          resolvedVariantPrices.set(
            sv.id,
            normalizePriceString(body.retailPrice, basePricing.roundedSellingPrice)
          );
        }
      }

      const allPrices = Array.from(resolvedVariantPrices.values()).map(Number).filter((n) => n > 0);
      const productBasePrice =
        allPrices.length > 0
          ? Math.min(...allPrices).toFixed(2)
          : normalizePriceString(body.retailPrice, basePricing.roundedSellingPrice);

      const uniqueSuffix = `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`.toUpperCase();
      const storeSku = `TRM-IMP-${uniqueSuffix}`;
      const slug = `${slugify(title)}-${uniqueSuffix.toLowerCase()}`;

      const variantSizes = sp.variants
        .map((sv) => {
          const a = sv.attributes as { size?: string; length?: string };
          return a.length ?? a.size ?? "";
        })
        .filter(Boolean);
      const sizeGuideType =
        body.sizeGuideType ?? inferSizeGuideType(fallbackCat.slug, title, variantSizes);

      const product = await db.product.create({
        data: {
          storeId: store.id,
          categoryId: fallbackCat.id,
          sku: storeSku,
          slug,
          title,
          subtitle: cleanSubtitle,
          description,
          specifications: cleanSpecs as object,
          sizeGuideType,
          status: body.publishNow ? "ACTIVE" : "DRAFT",
          isFeatured: Boolean(body.isFeatured),
          isBestseller: Boolean(body.isBestseller),
          isNewArrival: body.isNewArrival !== false,
          basePrice: productBasePrice,
          baseCurrency: "USD",
          isDemo: sp.supplier.isDemo,
        },
      });

      const imgs = Array.isArray(sp.images)
        ? (sp.images as string[]).filter((u) => typeof u === "string" && u.length > 0)
        : [];
      const rawPayloadObj = (sp.rawPayload ?? {}) as {
        colorImages?: Array<{ color: string; url: string }>;
        videos?: Array<{ url: string; posterUrl?: string | null }>;
      };
      const colorImages = Array.isArray(rawPayloadObj.colorImages) ? rawPayloadObj.colorImages : [];
      const stagedVideos = extractVideosFromRawPayload(rawPayloadObj);
      const seenUrls = new Set<string>();
      const imageRows: Array<{
        productId: string;
        url: string;
        altText: string;
        sortOrder: number;
        isPrimary: boolean;
        variantColor: string | null;
      }> = [];

      const colorByUrl = new Map<string, string>();
      for (const ci of colorImages) {
        if (ci?.url && ci?.color && !colorByUrl.has(ci.url)) {
          colorByUrl.set(ci.url, ci.color);
        }
      }

      for (const url of imgs) {
        if (seenUrls.has(url)) continue;
        seenUrls.add(url);
        imageRows.push({
          productId: product.id,
          url,
          altText: `${title} image ${imageRows.length + 1}`,
          sortOrder: imageRows.length,
          isPrimary: imageRows.length === 0,
          variantColor: colorByUrl.get(url) ?? null,
        });
      }

      for (const ci of colorImages) {
        if (!ci?.url || !ci?.color || seenUrls.has(ci.url)) continue;
        seenUrls.add(ci.url);
        imageRows.push({
          productId: product.id,
          url: ci.url,
          altText: `${title} — ${ci.color}`,
          sortOrder: imageRows.length,
          isPrimary: imageRows.length === 0,
          variantColor: ci.color,
        });
      }

      if (imageRows.length > 0) {
        await db.productImage.createMany({ data: imageRows });
      }
      if (stagedVideos.length > 0) {
        await saveProductVideos(product.id, stagedVideos).catch(() => {});
      }

      let vIdx = 0;
      for (const sv of sp.variants) {
        vIdx++;
        const attrs = sv.attributes as { size?: string; color?: string; colorHex?: string; length?: string };
        const label = `${attrs.color ?? "Default"} / ${attrs.length ?? attrs.size ?? "Standard"}`;
        const varSku = `${storeSku}-${String(vIdx).padStart(2, "0")}-${sv.sku.replace(/[^A-Z0-9]/gi, "").slice(-4) || "V"}`;
        const resolvedHex = attrs.color ? resolveColorHex(attrs.color, attrs.colorHex) : null;
        const variantSellPrice = resolvedVariantPrices.get(sv.id) ?? productBasePrice;
        const variant = await db.productVariant.create({
          data: {
            productId: product.id,
            sku: varSku,
            title: label,
            size: attrs.size ?? null,
            color: attrs.color ?? null,
            colorHex: resolvedHex,
            length: attrs.length ?? null,
            price: variantSellPrice,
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
        after: {
          sourceId: sp.externalProductId,
          basePrice: productBasePrice,
          variablePricing: hasVariableSupplierPricing,
          isFeatured: Boolean(body.isFeatured),
        },
      });

      if (product.status === "ACTIVE") {
        await notifySubscribersOfNewProduct(product.id).catch(() => {});
      }

      return NextResponse.json({ product, pricing: basePricing }, { status: 201 });
    }

    // One-step Quick Import (used by "Import 10 Products" batch button — avoids serverless timeouts)
    if (body.mode === "quick-import") {
      const parsedQuick = importProductUrlSchema.safeParse(body);
      if (!parsedQuick.success) {
        return NextResponse.json(
          { error: parsedQuick.error.issues[0]?.message ?? "Invalid import URL" },
          { status: 422 }
        );
      }
      const supplier = await db.supplier.findUnique({ where: { id: parsedQuick.data.supplierId } });
      if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

      const provider = await resolveProviderForSupplier(store.id, supplier.adapterKey);
      const catalogItem = await provider.getProduct(parsedQuick.data.sourceUrl);

      // Deduplicate against already-imported live Product
      const existingSp = await db.supplierProduct.findUnique({
        where: {
          supplierId_externalProductId: {
            supplierId: supplier.id,
            externalProductId: catalogItem.externalProductId,
          },
        },
        select: { id: true, importedProductId: true },
      });
      if (existingSp?.importedProductId) {
        const alive = await db.product.findUnique({
          where: { id: existingSp.importedProductId },
          select: { id: true, slug: true, sku: true, status: true },
        });
        if (alive) {
          if (body.publishNow !== false && alive.status !== "ACTIVE") {
            const published = await db.product.update({
              where: { id: alive.id },
              data: { status: "ACTIVE" },
              select: { id: true, slug: true, sku: true, status: true },
            });
            await db.supplierProduct.update({
              where: { id: existingSp.id },
              data: { importStatus: "PUBLISHED" },
            });
            await logAuditEvent({
              storeId: store.id,
              actorId: session.userId,
              actorEmail: session.email,
              action: "SUPPLIER_PRODUCT_PUBLISHED",
              entityType: "Product",
              entityId: published.id,
              before: { status: alive.status },
              after: { status: "ACTIVE", sourceId: catalogItem.externalProductId },
            });
            await notifySubscribersOfNewProduct(published.id).catch(() => {});
            return NextResponse.json({
              product: published,
              skipped: false,
              promotedFromStatus: alive.status,
              needsAiDescription: false,
            });
          }
          return NextResponse.json({
            skipped: true,
            reason: alive.status === "ACTIVE" ? "Already published" : "Already imported",
            product: alive,
            externalProductId: catalogItem.externalProductId,
          });
        }
      }

      const colorImageMap = new Map<string, string>();
      for (const v of catalogItem.variants) {
        if (v.attributes.color && v.imageUrl && !colorImageMap.has(v.attributes.color)) {
          colorImageMap.set(v.attributes.color, v.imageUrl);
        }
      }
      const colorImages = Array.from(colorImageMap.entries()).map(([color, url]) => ({ color, url }));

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
          images: catalogItem.images,
          rawPayload: {
            adapter: supplier.adapterKey,
            isDemo: provider.isDemo,
            colorImages,
            videos: catalogItem.videos ?? [],
          },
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
          rawPayload: {
            adapter: supplier.adapterKey,
            isDemo: provider.isDemo,
            colorImages,
            videos: catalogItem.videos ?? [],
          },
          currency: catalogItem.currency,
          baseCost: catalogItem.baseCost,
          shippingCost: catalogItem.shippingCost,
          importStatus: "STAGED",
          lastSyncedAt: new Date(),
        },
      });

      const stagedVariants = await Promise.all(
        catalogItem.variants.map((v) =>
          db.supplierVariant.upsert({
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
          })
        )
      );

      const targetCategorySlug = body.categorySlug ?? catalogItem.categoryHint ?? "womens-clothing";
      await ensureCoreCategories(store.id);
      const category = await db.category.findFirst({ where: { storeId: store.id, slug: targetCategorySlug } });
      const fallbackCat = category ?? (await db.category.findFirst({ where: { storeId: store.id } }));
      if (!fallbackCat) return NextResponse.json({ error: "No store category exists" }, { status: 400 });

      const title = catalogItem.title.replace(/^\[DEMO\]\s*/i, "");
      const description = sanitizeCustomerDescription(catalogItem.description);
      const cleanSpecs = sanitizeCustomerSpecs(catalogItem.specifications);
      const { config: ruleConfig } = await resolvePricingRuleConfig(store.id, fallbackCat.slug);

      const priceMap = new Map<string, string>();
      for (const sv of stagedVariants) {
        const vp = calculateTieredSellingPrice(sv.costPrice.toString(), sv.shippingCost.toString(), {
          includeShipping: ruleConfig.includeShipping,
          currencyConversionRate: ruleConfig.currencyConversionRate,
          paymentFeePercent: ruleConfig.paymentFeePercent,
          paymentFeeFixed: ruleConfig.paymentFeeFixed,
          roundingRule: ruleConfig.roundingRule,
        });
        priceMap.set(sv.id, vp.roundedSellingPrice);
      }
      const nums = Array.from(priceMap.values()).map(Number).filter((n) => n > 0);
      const productBasePrice = nums.length > 0 ? Math.min(...nums).toFixed(2) : "0.00";

      const uniqueSuffix = `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`.toUpperCase();
      const storeSku = `TRM-IMP-${uniqueSuffix}`;
      const slug = `${slugify(title)}-${uniqueSuffix.toLowerCase()}`;
      const variantSizes = stagedVariants
        .map((sv) => {
          const a = sv.attributes as { size?: string; length?: string };
          return a.length ?? a.size ?? "";
        })
        .filter(Boolean);
      const sizeGuideType = inferSizeGuideType(fallbackCat.slug, title, variantSizes);

      const product = await db.product.create({
        data: {
          storeId: store.id,
          categoryId: fallbackCat.id,
          sku: storeSku,
          slug,
          title,
          subtitle: null,
          description,
          specifications: cleanSpecs as object,
          sizeGuideType,
          status: body.publishNow !== false ? "ACTIVE" : "DRAFT",
          isFeatured: false,
          isBestseller: false,
          isNewArrival: true,
          basePrice: productBasePrice,
          baseCurrency: "USD",
          isDemo: supplier.isDemo,
        },
      });

      const seenUrls = new Set<string>();
      const colorByUrl = new Map<string, string>();
      for (const ci of colorImages) {
        if (!colorByUrl.has(ci.url)) colorByUrl.set(ci.url, ci.color);
      }
      const imageRows: Array<{
        productId: string;
        url: string;
        altText: string;
        sortOrder: number;
        isPrimary: boolean;
        variantColor: string | null;
      }> = [];
      for (const url of catalogItem.images) {
        if (!url || seenUrls.has(url)) continue;
        seenUrls.add(url);
        imageRows.push({
          productId: product.id,
          url,
          altText: `${title} image ${imageRows.length + 1}`,
          sortOrder: imageRows.length,
          isPrimary: imageRows.length === 0,
          variantColor: colorByUrl.get(url) ?? null,
        });
      }
      for (const ci of colorImages) {
        if (!ci.url || seenUrls.has(ci.url)) continue;
        seenUrls.add(ci.url);
        imageRows.push({
          productId: product.id,
          url: ci.url,
          altText: `${title} — ${ci.color}`,
          sortOrder: imageRows.length,
          isPrimary: imageRows.length === 0,
          variantColor: ci.color,
        });
      }
      if (imageRows.length > 0) {
        await db.productImage.createMany({ data: imageRows });
      }
      if (catalogItem.videos && catalogItem.videos.length > 0) {
        await saveProductVideos(
          product.id,
          catalogItem.videos.map((v, idx) => ({
            id: `sup-vid-${idx}`,
            url: v.url,
            posterUrl: v.posterUrl ?? null,
            source: "supplier",
          }))
        ).catch(() => {});
      }

      for (let i = 0; i < stagedVariants.length; i++) {
        const sv = stagedVariants[i]!;
        const attrs = sv.attributes as { size?: string; color?: string; colorHex?: string; length?: string };
        const label = `${attrs.color ?? "Default"} / ${attrs.length ?? attrs.size ?? "Standard"}`;
        const varSku = `${storeSku}-${String(i + 1).padStart(2, "0")}-${sv.sku.replace(/[^A-Z0-9]/gi, "").slice(-4) || "V"}`;
        const variant = await db.productVariant.create({
          data: {
            productId: product.id,
            sku: varSku,
            title: label,
            size: attrs.size ?? null,
            color: attrs.color ?? null,
            colorHex: attrs.color ? resolveColorHex(attrs.color, attrs.colorHex) : null,
            length: attrs.length ?? null,
            price: priceMap.get(sv.id) ?? productBasePrice,
            currency: "USD",
            availabilityStatus: sv.stockQuantity > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          },
        });
        await db.inventory.create({
          data: {
            variantId: variant.id,
            localStock: sv.stockQuantity,
            supplierStock: sv.stockQuantity,
            lastSyncedAt: new Date(),
          },
        });
        await db.productMapping.create({
          data: {
            storeVariantId: variant.id,
            supplierVariantId: sv.id,
            supplierId: supplier.id,
            isPrimary: true,
            mappingStatus: "MAPPED",
            verifiedBy: session.userId,
            verifiedAt: new Date(),
          },
        });
      }

      await db.supplierProduct.update({
        where: { id: staged.id },
        data: {
          importStatus: body.publishNow !== false ? "PUBLISHED" : "DRAFT_CREATED",
          importedProductId: product.id,
        },
      });

      await logAuditEvent({
        storeId: store.id,
        actorId: session.userId,
        actorEmail: session.email,
        action: body.publishNow !== false ? "SUPPLIER_PRODUCT_BULK_PUBLISHED" : "SUPPLIER_PRODUCT_BULK_DRAFTED",
        entityType: "Product",
        entityId: product.id,
        after: { sourceId: catalogItem.externalProductId, basePrice: productBasePrice, variantCount: stagedVariants.length },
      });

      if (product.status === "ACTIVE") {
        await notifySubscribersOfNewProduct(product.id).catch(() => {});
      }

      return NextResponse.json(
        {
          product,
          skipped: false,
          needsAiDescription: description.trim().length < 24,
          categoryName: fallbackCat.name,
          existingDescription: description,
          specs: cleanSpecs,
          variantLabels: stagedVariants
            .slice(0, 12)
            .map((sv) => Object.values(sv.attributes as Record<string, string>).filter(Boolean).join(" / ")),
        },
        { status: 201 }
      );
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
      const { config: ruleConfig } = await resolvePricingRuleConfig(
        store.id,
        catalogItem.categoryHint
      );
      const variantsWithPricing = catalogItem.variants.map((v) => {
        const breakdown = calculateTieredSellingPrice(v.costPrice, v.shippingCost, {
          includeShipping: ruleConfig.includeShipping,
          currencyConversionRate: ruleConfig.currencyConversionRate,
          paymentFeePercent: ruleConfig.paymentFeePercent,
          paymentFeeFixed: ruleConfig.paymentFeeFixed,
          roundingRule: ruleConfig.roundingRule,
        });
        return {
          ...v,
          suggestedPrice: breakdown.roundedSellingPrice,
          estimatedProfit: breakdown.estimatedGrossProfit,
          marginPercent: breakdown.marginPercent,
          tierLabel: breakdown.tierLabel,
        };
      });
      const costSet = new Set(
        catalogItem.variants.map((v) => `${v.costPrice}:${v.shippingCost}`)
      );
      return NextResponse.json({
        preview: {
          ...catalogItem,
          variants: variantsWithPricing,
        },
        pricingRuleName: "Automatic Tiered Profit Engine (<$15 → +$10 net profit)",
        hasVariablePricing: costSet.size > 1,
        isDemo: provider.isDemo,
      });
    }

    // Collect unique per-color variant images so imported AliExpress items swap photos on color click
    const colorImageMap = new Map<string, string>();
    for (const v of catalogItem.variants) {
      if (v.attributes.color && v.imageUrl && !colorImageMap.has(v.attributes.color)) {
        colorImageMap.set(v.attributes.color, v.imageUrl);
      }
    }
    const colorImages = Array.from(colorImageMap.entries()).map(([color, url]) => ({ color, url }));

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
        images: catalogItem.images,
        rawPayload: {
          adapter: supplier.adapterKey,
          isDemo: provider.isDemo,
          colorImages,
          videos: catalogItem.videos ?? [],
        },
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
        rawPayload: {
          adapter: supplier.adapterKey,
          isDemo: provider.isDemo,
          colorImages,
          videos: catalogItem.videos ?? [],
        },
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
