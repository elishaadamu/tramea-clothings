import { z } from "zod";
import { CUSTOMER_ORDER_STATUSES, ROLE_CODES, SUPPLIER_ORDER_STATUSES } from "@tramea/shared";

export const moneyStringSchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid non-negative amount (up to 2 decimals)");

export const emailSchema = z.string().trim().email("Enter a valid email address").max(255);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long");

/* Auth & Profile */
export const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(120),
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().max(40).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  image: z
    .string()
    .trim()
    .max(350000, "Profile photo is too large (max ~250KB). Choose a smaller image.")
    .refine(
      (val) =>
        val === "" ||
        val.startsWith("https://") ||
        val.startsWith("http://") ||
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
      "Profile photo must be an uploaded JPG/PNG/WebP image or an http(s) URL."
    )
    .optional()
    .nullable(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(120),
  phone: z.string().trim().min(6, "Phone number is required").max(40),
  line1: z.string().trim().min(3, "Street address is required").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2, "State/region is required").max(100),
  postalCode: z.string().trim().max(24).optional().or(z.literal("")),
  country: z.string().trim().min(2, "Country is required").max(80),
  isDefaultShipping: z.boolean().optional().default(false),
  isDefaultBilling: z.boolean().optional().default(false),
});

/* Catalog */
export const productStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);

export const productCreateSchema = z.object({
  title: z.string().trim().min(3).max(180),
  subtitle: z.string().trim().max(240).optional().or(z.literal("")),
  sku: z.string().trim().min(3).max(64),
  slug: z.string().trim().min(3).max(180).optional(),
  categoryId: z.string().min(1, "Category is required"),
  description: z.string().trim().min(10).max(5000),
  basePrice: moneyStringSchema,
  compareAtPrice: moneyStringSchema.optional().or(z.literal("")),
  currency: z.enum(["USD", "NGN", "GBP", "EUR"]).default("USD"),
  status: productStatusSchema.default("DRAFT"),
  isFeatured: z.boolean().optional().default(false),
  isBestseller: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  sizeGuideType: z.string().trim().max(40).default("APPAREL"),
});

export const variantCreateSchema = z.object({
  productId: z.string().min(1),
  sku: z.string().trim().min(3).max(80),
  title: z.string().trim().min(1).max(120),
  size: z.string().trim().max(32).optional().or(z.literal("")),
  color: z.string().trim().max(40).optional().or(z.literal("")),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional()
    .or(z.literal("")),
  length: z.string().trim().max(32).optional().or(z.literal("")),
  price: moneyStringSchema,
  compareAtPrice: moneyStringSchema.optional().or(z.literal("")),
  localStock: z.coerce.number().int().min(0).max(100000),
  isActive: z.boolean().optional().default(true),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(80),
  description: z.string().trim().max(600).optional().or(z.literal("")),
  imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const reviewCreateSchema = z.object({
  productId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(10).max(2000),
  authorName: z.string().trim().min(2).max(80).optional(),
});

/* Cart & Checkout */
export const addToCartSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(20),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(20),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, "Full name is required").max(120),
  customerEmail: emailSchema,
  customerPhone: z.string().trim().min(6, "Phone number is required").max(40),
  shippingAddress: z.object({
    line1: z.string().trim().min(3, "Address line 1 is required").max(200),
    line2: z.string().trim().max(200).optional().or(z.literal("")),
    city: z.string().trim().min(2, "City is required").max(100),
    state: z.string().trim().min(2, "State/region is required").max(100),
    postalCode: z.string().trim().max(24).optional().or(z.literal("")),
    country: z.string().trim().min(2, "Country is required").max(80),
  }),
  shippingMethod: z.enum(["STANDARD", "EXPRESS"]),
  paymentProvider: z.enum(["DEMO_SANDBOX", "PAYSTACK", "FLUTTERWAVE"]),
  couponCode: z.string().trim().max(40).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  idempotencyKey: z.string().trim().min(8).max(120),
});

/* Dropshipping Engine */
export const supplierSchema = z.object({
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(120),
  adapterKey: z.enum(["mock", "aliexpress"]),
  country: z.string().trim().min(2).max(60),
  status: z.enum(["ACTIVE", "PAUSED", "PENDING_SETUP", "DISABLED"]).default("ACTIVE"),
  reliabilityScore: z.coerce.number().int().min(0).max(100).default(90),
  avgProcessingDays: z.coerce.number().int().min(1).max(30).default(2),
  isDemo: z.boolean().default(true),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const importProductUrlSchema = z.object({
  supplierId: z.string().min(1),
  sourceUrl: z.string().trim().min(6, "Paste a product URL or mock product ID").max(500),
});

export const pricingRuleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  scope: z.enum(["GLOBAL", "CATEGORY", "PRODUCT", "SUPPLIER"]),
  scopeId: z.string().trim().max(120).optional().or(z.literal("")),
  markupType: z.enum(["FIXED", "PERCENTAGE"]),
  markupValue: moneyStringSchema,
  includeShipping: z.boolean().default(true),
  currencyConversionRate: z
    .string()
    .regex(/^\d+(\.\d{1,6})?$/, "Invalid FX rate")
    .default("1.00"),
  paymentFeePercent: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/)
    .default("2.90"),
  paymentFeeFixed: moneyStringSchema.default("0.30"),
  minProfitAmount: moneyStringSchema.default("8.00"),
  roundingRule: z.enum(["NONE", "END_99", "END_95", "WHOLE", "NEAREST_5"]).default("END_99"),
  priority: z.coerce.number().int().min(0).max(1000).default(100),
  isActive: z.boolean().default(true),
});

export const mappingCreateSchema = z.object({
  storeVariantId: z.string().min(1),
  supplierVariantId: z.string().min(1),
  isPrimary: z.boolean().default(true),
  priority: z.coerce.number().int().min(1).max(100).default(1),
  attributeNotes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const orderStatusUpdateSchema = z.object({
  toStatus: z.enum(CUSTOMER_ORDER_STATUSES),
  reason: z.string().trim().max(300).optional(),
});

export const supplierOrderActionSchema = z.object({
  action: z.enum(["APPROVE", "SUBMIT", "RETRY", "CANCEL", "SYNC_TRACKING"]),
  reason: z.string().trim().max(300).optional(),
});

export const supplierOrderStatusSchema = z.enum(SUPPLIER_ORDER_STATUSES);

/* Coupons & Settings */
export const couponSchema = z.object({
  code: z.string().trim().min(3).max(32).transform((s) => s.toUpperCase()),
  description: z.string().trim().max(240).optional().or(z.literal("")),
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: moneyStringSchema,
  minOrderAmount: moneyStringSchema.default("0.00"),
  maxDiscountAmount: moneyStringSchema.optional().or(z.literal("")),
  usageLimit: z.coerce.number().int().min(1).max(100000).optional(),
  isActive: z.boolean().default(true),
});

export const newsletterSchema = z.object({
  email: emailSchema,
  source: z.string().trim().max(40).default("footer"),
});

export const contactFormSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(3000),
});

export const integrationCredentialSchema = z.object({
  providerKey: z.enum(["aliexpress", "paystack", "flutterwave"]),
  environment: z.enum(["SANDBOX", "PRODUCTION"]).default("SANDBOX"),
  appKey: z.string().trim().max(255).optional().or(z.literal("")),
  appSecret: z.string().trim().max(512).optional().or(z.literal("")),
  accessToken: z.string().trim().max(1024).optional().or(z.literal("")),
  refreshToken: z.string().trim().max(1024).optional().or(z.literal("")),
});

export const storeSettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(100),
  supportEmail: emailSchema,
  defaultCurrency: z.enum(["USD", "NGN", "GBP", "EUR"]),
  freeShippingThreshold: moneyStringSchema,
  standardShippingRate: moneyStringSchema,
  expressShippingRate: moneyStringSchema,
  taxRatePercent: z.string().regex(/^\d+(\.\d{1,2})?$/),
  announcementText: z.string().trim().max(200),
  requireManualSupplierApproval: z.boolean(),
  demoModeBannerEnabled: z.boolean(),
});

export const adminUserRoleSchema = z.object({
  userId: z.string().min(1),
  roleCode: z.enum(ROLE_CODES),
});

export const refundSchema = z.object({
  orderId: z.string().min(1),
  amount: moneyStringSchema,
  reason: z.string().trim().min(4).max(300),
});
