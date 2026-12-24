import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { hashPassword } from "better-auth/crypto";

const __seedDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__seedDir, "../../../.env") });
dotenv.config();
import {
  addMoney,
  BRAND,
  multiplyMoneyByInt,
  PERMISSIONS,
  ROLE_PERMISSION_MATRIX,
  subtractMoney,
} from "@tramea/shared";
import {
  DEFAULT_DEMO_SHIPPING,
  DEMO_SUPPLIER_CODE,
  DEMO_SUPPLIER_NAME,
  MOCK_CATALOG_BLUEPRINTS,
} from "@tramea/supplier-mock";
import { encryptCredentialPayload } from "@tramea/supplier-core";
import { createPrismaClient } from "./index";

const ROLE_DEFINITIONS = [
  { code: "SUPER_ADMIN", name: "Super Administrator", description: "Full access across storefront, finance, settings, RBAC, and Miterline." },
  { code: "OPERATIONS_MANAGER", name: "Operations Manager", description: "Orders, supplier fulfillment approval, pricing rules, inventory sync, and jobs." },
  { code: "CATALOG_MANAGER", name: "Catalog Manager", description: "Products, categories, variants, imports, pricing rules, and promotions." },
  { code: "SUPPORT_AGENT", name: "Support Agent", description: "Read-only access to orders, customers, payments, and shipment tracking." },
  { code: "CUSTOMER", name: "Customer", description: "Storefront shopping account with self-service order tracking and wishlist." },
] as const;

const CATEGORIES = [
  {
    slug: "womens-clothing",
    name: "Women's Clothing",
    description: "Architectural tailoring, fluid bias satin, and elevated everyday silhouettes.",
    imageUrl: "/images/cat-clothing.jpg",
    sortOrder: 1,
  },
  {
    slug: "lingerie-underwear",
    name: "Lingerie & Intimates",
    description: "Mulberry silk bralettes, French-style Chantilly lace, and seamless daily foundations.",
    imageUrl: "/images/cat-lingerie.jpg",
    sortOrder: 2,
  },
  {
    slug: "hair-extensions",
    name: "Hair Extensions & Wigs",
    description: "Unprocessed 100% virgin human hair bundles, HD Swiss lace wigs, and closures.",
    imageUrl: "/images/cat-hair.jpg",
    sortOrder: 3,
  },
  {
    slug: "jewelry",
    name: "Jewelry",
    description: "Architectural earrings, sculptural cuffs, fine chains, and signet rings finished for daily wear.",
    imageUrl: null,
    sortOrder: 4,
  },
  {
    slug: "accessories",
    name: "Fashion & Hair Accessories",
    description: "Mulberry silk scarves, Italian acetate claws, sculptural bags, and wardrobe finishing pieces.",
    imageUrl: "/images/cat-accessories.jpg",
    sortOrder: 5,
  },
] as const;

export async function runSeed(connectionString?: string) {
  const prisma = createPrismaClient(connectionString);
  console.log("Seeding TRAMÉA & Miterline database (idempotent)...");

  try {
    // 1. Default Store (multi-tenant SaaS boundary)
    const store = await prisma.store.upsert({
      where: { slug: BRAND.asciiName },
      update: { name: BRAND.name },
      create: {
        slug: BRAND.asciiName,
        name: BRAND.name,
        defaultCurrency: "USD",
        isDemo: true,
      },
    });

    await prisma.storeSettings.upsert({
      where: { storeId: store.id },
      update: {},
      create: {
        storeId: store.id,
        storeName: BRAND.name,
        supportEmail: BRAND.supportEmail,
        defaultCurrency: "USD",
        supportedCurrencies: ["USD", "NGN", "GBP", "EUR"],
        freeShippingThreshold: "180.00",
        standardShippingRate: "12.00",
        expressShippingRate: "28.00",
        taxRatePercent: "7.50",
        announcementText: "Complimentary standard shipping over $180 — Demo storefront (no live charges)",
        requireManualSupplierApproval: true,
        demoModeBannerEnabled: true,
        activePaymentProviders: ["DEMO_SANDBOX", "PAYSTACK", "FLUTTERWAVE"],
      },
    });

    // 2. RBAC Permissions & Roles
    const permMap = new Map<string, string>();
    for (const key of PERMISSIONS) {
      const perm = await prisma.permission.upsert({
        where: { key },
        update: {},
        create: { key, description: `Allows ${key.replace(":", " ")}` },
      });
      permMap.set(key, perm.id);
    }

    const roleMap = new Map<string, string>();
    for (const r of ROLE_DEFINITIONS) {
      const role = await prisma.role.upsert({
        where: { code: r.code },
        update: { name: r.name, description: r.description },
        create: { code: r.code, name: r.name, description: r.description },
      });
      roleMap.set(r.code, role.id);

      const allowed = ROLE_PERMISSION_MATRIX[r.code];
      for (const permKey of allowed) {
        const permId = permMap.get(permKey);
        if (!permId) continue;
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
          update: {},
          create: { roleId: role.id, permissionId: permId },
        });
      }
    }

    // 3. Seeded Demo Accounts (using Better Auth scrypt hashPassword)
    const demoUsers = [
      { email: "admin@tramea.example", name: "Nadia Mensah", pass: "TrameaAdmin!2026", role: "SUPER_ADMIN", phone: "+2348010001001" },
      { email: "ops@tramea.example", name: "Daniel Okafor", pass: "TrameaOps!2026", role: "OPERATIONS_MANAGER", phone: "+2348010001002" },
      { email: "catalog@tramea.example", name: "Claire Beaumont", pass: "TrameaCat!2026", role: "CATALOG_MANAGER", phone: "+442079460103" },
      { email: "amara@tramea.example", name: "Amara Adeyemi", pass: "TrameaShop!2026", role: "CUSTOMER", phone: "+2348095550199" },
      { email: "elena@tramea.example", name: "Elena Laurent", pass: "TrameaShop!2026", role: "CUSTOMER", phone: "+447700900123" },
    ];

    const userMap = new Map<string, string>();
    for (const u of demoUsers) {
      const user = await prisma.user.upsert({
        where: { email: u.email },
        update: { name: u.name, phone: u.phone },
        create: {
          email: u.email,
          name: u.name,
          phone: u.phone,
          emailVerified: true,
        },
      });
      userMap.set(u.email, user.id);

      const passwordHash = await hashPassword(u.pass);
      await prisma.account.upsert({
        where: { providerId_accountId: { providerId: "credential", accountId: user.id } },
        update: { password: passwordHash },
        create: {
          providerId: "credential",
          accountId: user.id,
          userId: user.id,
          password: passwordHash,
        },
      });

      const roleId = roleMap.get(u.role)!;
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }

    const amaraId = userMap.get("amara@tramea.example")!;
    const elenaId = userMap.get("elena@tramea.example")!;
    const adminId = userMap.get("admin@tramea.example")!;

    // Default customer address for Amara (idempotent lookup)
    const existingAddr = await prisma.address.findFirst({ where: { userId: amaraId, label: "Victoria Island Home" } });
    if (!existingAddr) {
      await prisma.address.create({
        data: {
          userId: amaraId,
          label: "Victoria Island Home",
          recipientName: "Amara Adeyemi",
          phone: "+2348095550199",
          line1: "14 Adeola Odeku Crescent",
          line2: "Suite 3B",
          city: "Lagos",
          state: "Lagos",
          postalCode: "101241",
          country: "Nigeria",
          isDefaultShipping: true,
          isDefaultBilling: true,
        },
      });
    }

    // 4. Categories
    const categoryMap = new Map<string, string>();
    for (const c of CATEGORIES) {
      const cat = await prisma.category.upsert({
        where: { storeId_slug: { storeId: store.id, slug: c.slug } },
        update: { name: c.name, description: c.description, imageUrl: c.imageUrl, sortOrder: c.sortOrder },
        create: {
          storeId: store.id,
          slug: c.slug,
          name: c.name,
          description: c.description,
          imageUrl: c.imageUrl,
          sortOrder: c.sortOrder,
          isActive: true,
        },
      });
      categoryMap.set(c.slug, cat.id);
    }

    // 5. Suppliers (Explicit DEMO Mock Supplier + Pending AliExpress Placeholder)
    const demoSupplier = await prisma.supplier.upsert({
      where: { code: DEMO_SUPPLIER_CODE },
      update: { name: DEMO_SUPPLIER_NAME, status: "ACTIVE", isDemo: true },
      create: {
        storeId: store.id,
        code: DEMO_SUPPLIER_CODE,
        name: DEMO_SUPPLIER_NAME,
        adapterKey: "mock",
        status: "ACTIVE",
        country: "International (Simulated)",
        reliabilityScore: 96,
        avgProcessingDays: 2,
        shippingMethods: JSON.parse(JSON.stringify(DEFAULT_DEMO_SHIPPING)),
        notes: "Explicit DEMO supplier powered by MockSupplierProvider. Zero real purchases are ever submitted.",
        isDemo: true,
      },
    });

    await prisma.supplier.upsert({
      where: { code: "AE-OPEN-PLATFORM" },
      update: {},
      create: {
        storeId: store.id,
        code: "AE-OPEN-PLATFORM",
        name: "AliExpress Open Platform (Pending Approval)",
        adapterKey: "aliexpress",
        status: "PENDING_SETUP",
        country: "CN",
        reliabilityScore: 0,
        avgProcessingDays: 3,
        shippingMethods: [],
        notes: "Awaiting official open.aliexpress.com app credentials and AE-Dropshipper permission approval.",
        isDemo: false,
      },
    });

    // 6. Pricing Rules
    const pricingRulesSeed = [
      {
        name: "Global Atelier Margin (2.4x Landed)",
        scope: "GLOBAL" as const,
        scopeId: null,
        markupType: "PERCENTAGE" as const,
        markupValue: "140.00",
        includeShipping: true,
        minProfitAmount: "16.00",
        roundingRule: "END_99" as const,
        priority: 10,
      },
      {
        name: "Virgin Hair Extensions Rule (125% Markup)",
        scope: "CATEGORY" as const,
        scopeId: categoryMap.get("hair-extensions")!,
        markupType: "PERCENTAGE" as const,
        markupValue: "125.00",
        includeShipping: true,
        minProfitAmount: "45.00",
        roundingRule: "NEAREST_5" as const,
        priority: 50,
      },
      {
        name: "Accessories Fixed Floor Rule",
        scope: "CATEGORY" as const,
        scopeId: categoryMap.get("accessories")!,
        markupType: "PERCENTAGE" as const,
        markupValue: "180.00",
        includeShipping: true,
        minProfitAmount: "12.00",
        roundingRule: "END_95" as const,
        priority: 40,
      },
    ];

    let globalRuleId: string | null = null;
    for (const pr of pricingRulesSeed) {
      const existing = await prisma.pricingRule.findFirst({ where: { storeId: store.id, name: pr.name } });
      if (!existing) {
        const created = await prisma.pricingRule.create({
          data: {
            storeId: store.id,
            name: pr.name,
            scope: pr.scope,
            scopeId: pr.scopeId,
            markupType: pr.markupType,
            markupValue: pr.markupValue,
            includeShipping: pr.includeShipping,
            currencyConversionRate: "1.000000",
            paymentFeePercent: "2.90",
            paymentFeeFixed: "0.30",
            minProfitAmount: pr.minProfitAmount,
            roundingRule: pr.roundingRule,
            priority: pr.priority,
            isActive: true,
          },
        });
        if (pr.scope === "GLOBAL") globalRuleId = created.id;
      } else if (pr.scope === "GLOBAL") {
        globalRuleId = existing.id;
      }
    }

    // 7. 32 Products + Images + Variants + SKUs + Inventory + Mock Supplier Listings + Mappings
    const seededVariants: Array<{
      id: string;
      sku: string;
      productId: string;
      productTitle: string;
      variantLabel: string;
      price: string;
      cost: string;
      ship: string;
      supplierVariantId: string;
      imageUrl: string;
    }> = [];

    let seededProdIdx = 0;
    for (const bp of MOCK_CATALOG_BLUEPRINTS) {
      seededProdIdx++;
      console.log(`[${seededProdIdx}/${MOCK_CATALOG_BLUEPRINTS.length}] Seeding ${bp.slug} (${bp.variants.length} variants)...`);
      const categoryId = categoryMap.get(bp.categoryHint)!;
      const product = await prisma.product.upsert({
        where: { slug: bp.slug },
        update: {
          title: bp.title,
          subtitle: bp.subtitle,
          description: bp.description,
          basePrice: bp.retailPrice,
          compareAtPrice: bp.compareAtPrice ?? null,
          status: "ACTIVE",
          isFeatured: Boolean(bp.isFeatured),
          isBestseller: Boolean(bp.isBestseller),
          isNewArrival: Boolean(bp.isNewArrival),
        },
        create: {
          storeId: store.id,
          categoryId,
          sku: bp.storeSku,
          slug: bp.slug,
          title: bp.title,
          subtitle: bp.subtitle,
          description: bp.description,
          specifications: bp.specifications,
          sizeGuideType: bp.sizeGuideType,
          status: "ACTIVE",
          isFeatured: Boolean(bp.isFeatured),
          isBestseller: Boolean(bp.isBestseller),
          isNewArrival: Boolean(bp.isNewArrival),
          baseCurrency: "USD",
          basePrice: bp.retailPrice,
          compareAtPrice: bp.compareAtPrice ?? null,
          isDemo: true,
        },
      });

      // Images (idempotent reset per product only if empty)
      const imgCount = await prisma.productImage.count({ where: { productId: product.id } });
      if (imgCount === 0) {
        await prisma.productImage.createMany({
          data: bp.images.map((url, idx) => ({
            productId: product.id,
            url,
            altText: `${bp.title} — editorial view ${idx + 1}`,
            sortOrder: idx,
            isPrimary: idx === 0,
          })),
        });
      }

      // SupplierProduct
      const supProduct = await prisma.supplierProduct.upsert({
        where: {
          supplierId_externalProductId: {
            supplierId: demoSupplier.id,
            externalProductId: bp.externalProductId,
          },
        },
        update: { importedProductId: product.id, importStatus: "PUBLISHED" },
        create: {
          supplierId: demoSupplier.id,
          externalProductId: bp.externalProductId,
          sourceUrl: bp.sourceUrl,
          title: `[DEMO] ${bp.title}`,
          subtitle: bp.subtitle,
          description: bp.description,
          categoryHint: bp.categoryHint,
          images: bp.images,
          specifications: bp.specifications,
          rawPayload: { adapter: "mock", isDemo: true, externalProductId: bp.externalProductId },
          currency: "USD",
          baseCost: bp.baseCost,
          shippingCost: bp.shippingCost,
          importStatus: "PUBLISHED",
          importedProductId: product.id,
          lastSyncedAt: new Date(),
        },
      });

      // Variants + Inventory + SupplierVariant + Mapping (parallelized across variants for fast remote seeding)
      await Promise.all(
        bp.variants.map(async (sv, vi) => {
          const sizeLabel = sv.attributes.length ?? sv.attributes.size ?? "One Size";
          const colorLabel = sv.attributes.color ?? "Default";
          const storeVarSku = `${bp.storeSku}-${colorLabel.replace(/[^A-Z0-9]/gi, "").slice(0, 3).toUpperCase()}-${sizeLabel.replace(/[^A-Z0-9]/gi, "").toUpperCase()}`;
          const priceDelta = sv.attributes.length ? vi * 22 : 0;
          const variantPrice = addMoney(bp.retailPrice, priceDelta.toFixed(2));
          const availability =
            sv.stockQuantity === 0 ? "OUT_OF_STOCK" : sv.stockQuantity <= 4 ? "LOW_STOCK" : "IN_STOCK";

          const [variant, supVariant] = await Promise.all([
            prisma.productVariant.upsert({
              where: { sku: storeVarSku },
              update: {
                price: variantPrice,
                availabilityStatus: availability,
                isActive: true,
              },
              create: {
                productId: product.id,
                sku: storeVarSku,
                title: `${colorLabel} / ${sizeLabel}`,
                size: sv.attributes.size ?? null,
                color: colorLabel,
                colorHex: sv.attributes.colorHex ?? null,
                length: sv.attributes.length ?? null,
                price: variantPrice,
                compareAtPrice: bp.compareAtPrice ? addMoney(bp.compareAtPrice, priceDelta.toFixed(2)) : null,
                currency: "USD",
                isActive: true,
                availabilityStatus: availability,
              },
            }),
            prisma.supplierVariant.upsert({
              where: {
                supplierProductId_externalVariantId: {
                  supplierProductId: supProduct.id,
                  externalVariantId: sv.externalVariantId,
                },
              },
              update: {
                stockQuantity: sv.stockQuantity,
                isAvailable: sv.isAvailable,
                costPrice: sv.costPrice,
                shippingCost: sv.shippingCost,
                lastSyncedAt: new Date(),
              },
              create: {
                supplierProductId: supProduct.id,
                externalVariantId: sv.externalVariantId,
                sku: sv.sku,
                attributes: sv.attributes,
                costPrice: sv.costPrice,
                shippingCost: sv.shippingCost,
                currency: "USD",
                stockQuantity: sv.stockQuantity,
                isAvailable: sv.isAvailable,
                lastSyncedAt: new Date(),
              },
            }),
          ]);

          await Promise.all([
            prisma.skuRecord.upsert({
              where: { code: storeVarSku },
              update: {},
              create: {
                storeId: store.id,
                code: storeVarSku,
                entityType: "VARIANT",
                productVariantId: variant.id,
              },
            }),
            prisma.inventory.upsert({
              where: { variantId: variant.id },
              update: { supplierStock: sv.stockQuantity, localStock: sv.stockQuantity, lastSyncedAt: new Date() },
              create: {
                variantId: variant.id,
                localStock: sv.stockQuantity,
                supplierStock: sv.stockQuantity,
                reservedStock: 0,
                lowStockThreshold: 5,
                trackInventory: true,
                lastSyncedAt: new Date(),
              },
            }),
            prisma.productMapping.upsert({
              where: {
                storeVariantId_supplierVariantId: {
                  storeVariantId: variant.id,
                  supplierVariantId: supVariant.id,
                },
              },
              update: { isPrimary: true, mappingStatus: "MAPPED" },
              create: {
                storeVariantId: variant.id,
                supplierVariantId: supVariant.id,
                supplierId: demoSupplier.id,
                isPrimary: true,
                priority: 1,
                mappingStatus: "MAPPED",
                attributeNotes: `Mapped ${colorLabel}/${sizeLabel} ↔ ${sv.sku}`,
                verifiedBy: adminId,
                verifiedAt: new Date(),
              },
            }),
          ]);

          if (vi === 0) {
            const histCount = await prisma.priceHistory.count({ where: { variantId: variant.id } });
            if (histCount === 0) {
              await prisma.priceHistory.create({
                data: {
                  variantId: variant.id,
                  supplierVariantId: supVariant.id,
                  oldPrice: sv.costPrice,
                  newPrice: variantPrice,
                  supplierCost: sv.costPrice,
                  shippingCost: sv.shippingCost,
                  currency: "USD",
                  reason: "Initial catalog seed pricing",
                  pricingRuleId: globalRuleId,
                  changedBy: "seed",
                },
              });
            }
            seededVariants.push({
              id: variant.id,
              sku: storeVarSku,
              productId: product.id,
              productTitle: bp.title,
              variantLabel: `${colorLabel} / ${sizeLabel}`,
              price: variantPrice,
              cost: sv.costPrice,
              ship: sv.shippingCost,
              supplierVariantId: supVariant.id,
              imageUrl: bp.images[0]!,
            });
          }
        })
      );
    }

    // 8. Coupons
    const coupons = [
      { code: "ATELIER10", description: "10% off welcome order over $100", discountType: "PERCENTAGE" as const, discountValue: "10.00", minOrderAmount: "100.00", maxDiscountAmount: "50.00" },
      { code: "WELCOME20", description: "$20 off first order over $150", discountType: "FIXED" as const, discountValue: "20.00", minOrderAmount: "150.00", maxDiscountAmount: null },
      { code: "HAIR15", description: "15% off hair collections over $180", discountType: "PERCENTAGE" as const, discountValue: "15.00", minOrderAmount: "180.00", maxDiscountAmount: "75.00" },
    ];
    for (const c of coupons) {
      await prisma.coupon.upsert({
        where: { code: c.code },
        update: {},
        create: {
          storeId: store.id,
          code: c.code,
          description: c.description,
          discountType: c.discountType,
          discountValue: c.discountValue,
          minOrderAmount: c.minOrderAmount,
          maxDiscountAmount: c.maxDiscountAmount,
          usageLimit: 500,
          isActive: true,
        },
      });
    }

    // 9. Customer Reviews (realistic editorial reviews on flagship pieces)
    const reviewSeeds = [
      { slug: "sable-belted-trench-dress", author: "Zainab B.", rating: 5, title: "Impeccable drape and tailoring", body: "The shoulder structure and cinnabar tone look extraordinary in person. Wore it to a gallery opening and felt completely composed all evening." },
      { slug: "sable-belted-trench-dress", author: "Hannah W.", rating: 5, title: "Heavy wool-silk quality", body: "Worth every cent. The lining feels cool and smooth and the belt holds cleanly without slipping." },
      { slug: "virgin-body-wave-hd-lace-wig", author: "Chioma E.", rating: 5, title: "Lace genuinely disappears", body: "Minimal plucking needed straight out of the satin pouch. Zero shedding after my first wash and holds loose curls effortlessly." },
      { slug: "velvet-chantilly-bralette-set", author: "Camille R.", rating: 5, title: "Elevated everyday comfort", body: "The mulberry silk trim feels soft against the skin with gentle support that disappears under crisp shirts." },
      { slug: "faceted-brass-cuff-bracelet", author: "Ngozi K.", rating: 4, title: "Sculptural statement piece", body: "Gorgeous matte brushed finish that catches light subtly. Slightly snug hinge at first but sits comfortably on the wrist." },
      { slug: "bone-straight-closure-wig", author: "Tolu A.", rating: 5, title: "True mirror sheen", body: "Wore glueless straight from Lagos humidity to dinner and the bone straight texture stayed sleek without heavy products." },
    ];
    for (const r of reviewSeeds) {
      const prod = await prisma.product.findUnique({ where: { slug: r.slug } });
      if (!prod) continue;
      const exists = await prisma.review.findFirst({ where: { productId: prod.id, authorName: r.author } });
      if (!exists) {
        await prisma.review.create({
          data: {
            productId: prod.id,
            authorName: r.author,
            rating: r.rating,
            title: r.title,
            body: r.body,
            verifiedPurchase: true,
            status: "APPROVED",
          },
        });
      }
    }

    // 10. Sample Orders (Independent ORD-10001..10004 & SUP-50001..50003 for realistic Admin KPIs & charts)
    const now = Date.now();
    const day = 86_400_000;
    const sampleOrders = [
      {
        orderNumber: "ORD-10001",
        supplierOrderNumber: "SUP-50001",
        userId: amaraId,
        customerName: "Amara Adeyemi",
        customerEmail: "amara@tramea.example",
        status: "DELIVERED" as const,
        supStatus: "DELIVERED" as const,
        shipmentStatus: "DELIVERED" as const,
        daysAgo: 18,
        pickIdx: [0, 18],
      },
      {
        orderNumber: "ORD-10002",
        supplierOrderNumber: "SUP-50002",
        userId: amaraId,
        customerName: "Amara Adeyemi",
        customerEmail: "amara@tramea.example",
        status: "IN_TRANSIT" as const,
        supStatus: "SHIPPED" as const,
        shipmentStatus: "IN_TRANSIT" as const,
        daysAgo: 6,
        pickIdx: [10],
      },
      {
        orderNumber: "ORD-10003",
        supplierOrderNumber: "SUP-50003",
        userId: elenaId,
        customerName: "Elena Laurent",
        customerEmail: "elena@tramea.example",
        status: "SUPPLIER_ORDER_PENDING" as const,
        supStatus: "AWAITING_APPROVAL" as const,
        shipmentStatus: null,
        daysAgo: 2,
        pickIdx: [1, 26],
      },
      {
        orderNumber: "ORD-10004",
        supplierOrderNumber: null,
        userId: elenaId,
        customerName: "Elena Laurent",
        customerEmail: "elena@tramea.example",
        status: "SUPPLIER_ORDER_FAILED" as const,
        supStatus: "FAILED" as const,
        shipmentStatus: null,
        daysAgo: 1,
        pickIdx: [20],
      },
    ];

    for (const so of sampleOrders) {
      const existing = await prisma.order.findUnique({ where: { orderNumber: so.orderNumber } });
      if (existing) continue;

      const picks = so.pickIdx.map((i) => seededVariants[i % seededVariants.length]!);
      let subtotal = "0.00";
      let totalCost = "0.00";
      for (const p of picks) {
        subtotal = addMoney(subtotal, p.price);
        totalCost = addMoney(totalCost, p.cost, p.ship);
      }
      const shippingAmount = Number(subtotal) >= 180 ? "0.00" : "12.00";
      const taxAmount = "0.00";
      const totalAmount = addMoney(subtotal, shippingAmount, taxAmount);
      const grossProfit = subtractMoney(totalAmount, totalCost);
      const createdAt = new Date(now - so.daysAgo * day);

      const order = await prisma.order.create({
        data: {
          storeId: store.id,
          orderNumber: so.orderNumber,
          userId: so.userId,
          customerName: so.customerName,
          customerEmail: so.customerEmail,
          customerPhone: "+2348095550199",
          status: so.status,
          paymentStatus: "SUCCESS",
          currency: "USD",
          subtotal,
          discountAmount: "0.00",
          shippingAmount,
          taxAmount,
          totalAmount,
          estimatedGrossProfit: grossProfit,
          shippingMethod: "STANDARD",
          shippingAddress: {
            line1: so.userId === amaraId ? "14 Adeola Odeku Crescent" : "22 Kensington High Street",
            city: so.userId === amaraId ? "Lagos" : "London",
            state: so.userId === amaraId ? "Lagos" : "Greater London",
            postalCode: so.userId === amaraId ? "101241" : "W8 4PT",
            country: so.userId === amaraId ? "Nigeria" : "United Kingdom",
          },
          idempotencyKey: `seed-order-${so.orderNumber}`,
          isDemo: true,
          createdAt,
        },
      });

      const orderItems = [];
      for (const p of picks) {
        const oi = await prisma.orderItem.create({
          data: {
            orderId: order.id,
            productId: p.productId,
            variantId: p.id,
            sku: p.sku,
            productTitle: p.productTitle,
            variantLabel: p.variantLabel,
            imageUrl: p.imageUrl,
            quantity: 1,
            unitPrice: p.price,
            lineTotal: multiplyMoneyByInt(p.price, 1),
            supplierCostSnapshot: p.cost,
            shippingCostSnapshot: p.ship,
            currency: "USD",
          },
        });
        orderItems.push({ oi, p });
      }

      await prisma.orderStatusEvent.createMany({
        data: [
          { orderId: order.id, fromStatus: null, toStatus: "PENDING_PAYMENT", reason: "Checkout initiated", createdAt },
          { orderId: order.id, fromStatus: "PENDING_PAYMENT", toStatus: "PAID", reason: "Sandbox payment verified", createdAt: new Date(createdAt.getTime() + 60_000) },
          { orderId: order.id, fromStatus: "PAID", toStatus: so.status, reason: "Seeded lifecycle state", createdAt: new Date(createdAt.getTime() + 3_600_000) },
        ],
      });

      await prisma.payment.create({
        data: {
          orderId: order.id,
          provider: "DEMO_SANDBOX",
          providerReference: `DEMO-PAY-SEED-${so.orderNumber}`,
          idempotencyKey: `seed-pay-${so.orderNumber}`,
          status: "SUCCESS",
          amount: totalAmount,
          currency: "USD",
          feeEstimate: "2.40",
          webhookVerified: true,
          verifiedAt: new Date(createdAt.getTime() + 60_000),
          rawPayload: { mode: "DEMO_SANDBOX", seeded: true },
          createdAt,
        },
      });

      const supOrderNum = so.supplierOrderNumber ?? "SUP-50004";
      const supTotal = addMoney(
        ...orderItems.map(({ p }) => addMoney(p.cost, p.ship))
      );
      const supplierOrder = await prisma.supplierOrder.create({
        data: {
          supplierOrderNumber: supOrderNum,
          orderId: order.id,
          supplierId: demoSupplier.id,
          externalOrderId: so.supStatus === "AWAITING_APPROVAL" || so.supStatus === "FAILED" ? null : `DEMO-EXT-${supOrderNum}`,
          status: so.supStatus,
          paymentStatus: so.supStatus === "AWAITING_APPROVAL" || so.supStatus === "FAILED" ? "UNPAID" : "PAID_DEMO",
          fulfilmentStatus: so.supStatus === "FAILED" ? "WAREHOUSE_HOLD" : so.supStatus,
          shippingMethodCode: "MOCK-STD",
          supplierSubtotal: totalCost,
          supplierShippingCost: "6.50",
          supplierTotal: supTotal,
          currency: "USD",
          idempotencyKey: `seed-supord-${supOrderNum}`,
          retryCount: so.supStatus === "FAILED" ? 1 : 0,
          lastError: so.supStatus === "FAILED" ? "Simulated DEMO supplier rejection: temporary warehouse capacity hold. Safe to retry." : null,
          isDemo: true,
          createdAt,
        },
      });

      for (const { oi, p } of orderItems) {
        await prisma.supplierOrderItem.create({
          data: {
            supplierOrderId: supplierOrder.id,
            orderItemId: oi.id,
            supplierVariantId: p.supplierVariantId,
            quantity: 1,
            unitCost: p.cost,
            shippingCost: p.ship,
            currency: "USD",
          },
        });
      }

      if (so.shipmentStatus) {
        const shipment = await prisma.shipment.create({
          data: {
            orderId: order.id,
            supplierOrderId: supplierOrder.id,
            trackingNumber: `TRM-EX-${supOrderNum}`,
            carrier: "TRAMÉA Global Express (Demo)",
            trackingUrl: "/track",
            status: so.shipmentStatus,
            shippedAt: new Date(createdAt.getTime() + day),
            estimatedDeliveryAt: new Date(createdAt.getTime() + 8 * day),
            deliveredAt: so.shipmentStatus === "DELIVERED" ? new Date(createdAt.getTime() + 7 * day) : null,
          },
        });
        await prisma.trackingEvent.createMany({
          data: [
            { shipmentId: shipment.id, status: "LABEL_CREATED", location: "Atelier Origin Hub", description: "Parcel packed inside matte obsidian box and handed to carrier.", occurredAt: new Date(createdAt.getTime() + day) },
            { shipmentId: shipment.id, status: "IN_TRANSIT", location: "International Export Terminal", description: "Cleared export inspection and departed airfreight facility.", occurredAt: new Date(createdAt.getTime() + 3 * day) },
            ...(so.shipmentStatus === "DELIVERED"
              ? [{ shipmentId: shipment.id, status: "DELIVERED" as const, location: "Lagos — Victoria Island", description: "Signed for by recipient at front desk.", occurredAt: new Date(createdAt.getTime() + 7 * day) }]
              : [{ shipmentId: shipment.id, status: "IN_TRANSIT" as const, location: "Regional Customs Gateway", description: "In transit to final local courier hub.", occurredAt: new Date(createdAt.getTime() + 5 * day) }]),
          ],
        });
      }
    }

    // 11. Placeholder IntegrationCredential records (encrypted empty structure — unconfigured)
    for (const providerKey of ["aliexpress", "paystack", "flutterwave"] as const) {
      const exists = await prisma.integrationCredential.findUnique({
        where: {
          storeId_providerKey_environment: { storeId: store.id, providerKey, environment: "SANDBOX" },
        },
      });
      if (!exists) {
        const blob = encryptCredentialPayload({});
        await prisma.integrationCredential.create({
          data: {
            storeId: store.id,
            providerKey,
            environment: "SANDBOX",
            ...blob,
            keyHints: {},
            connectionStatus: providerKey === "aliexpress" ? "PERMISSION_PENDING" : "UNCONFIGURED",
            permissions:
              providerKey === "aliexpress"
                ? [
                    { name: "AE-Dropshipper", status: "REQUIRED" },
                    { name: "AE-Freight / AE-Logistics", status: "REQUIRED" },
                  ]
                : [],
          },
        });
      }
    }

    // 12. Initial SyncJobs & AuditLog
    await prisma.syncJob.upsert({
      where: { idempotencyKey: "seed-job-inv-001" },
      update: {},
      create: {
        storeId: store.id,
        queueName: "inventory-sync",
        executionMode: "INLINE_DEMO",
        status: "COMPLETED",
        idempotencyKey: "seed-job-inv-001",
        payload: { supplierCode: DEMO_SUPPLIER_CODE, source: "seed" },
        result: { checked: seededVariants.length, updated: seededVariants.length, isDemo: true },
        attempts: 1,
        startedAt: new Date(now - 3_600_000),
        completedAt: new Date(now - 3_595_000),
        createdBy: adminId,
      },
    });

    const auditCount = await prisma.auditLog.count({ where: { storeId: store.id } });
    if (auditCount === 0) {
      await prisma.auditLog.create({
        data: {
          storeId: store.id,
          actorId: adminId,
          actorEmail: "admin@tramea.example",
          action: "CATALOG_SEEDED",
          entityType: "Store",
          entityId: store.id,
          after: { products: MOCK_CATALOG_BLUEPRINTS.length, mode: "DEMO" },
        },
      });
    }

    console.log(`Seed complete: ${MOCK_CATALOG_BLUEPRINTS.length} demo products, 4 categories, 5 users, 4 sample orders.`);
  } finally {
    await prisma.$disconnect();
  }
}

// Allow direct execution via `tsx src/seed.ts`
const isDirectRun = process.argv[1]?.includes("seed");
if (isDirectRun) {
  runSeed().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
