import { BRAND, formatMoney, PALETTE } from "@tramea/shared";

/**
 * Branded HTML email templates for TRAMÉA.
 * Strictly solid colours, sharp architectural borders, geometric inline SVG header — zero gradients.
 */

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapEmailLayout(params: { title: string; preheader: string; bodyHtml: string; appUrl?: string }) {
  const appUrl = params.appUrl ?? "http://localhost:3000";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(params.title)}</title>
  <style type="text/css">
    @media only screen and (max-width: 560px) {
      .email-outer { padding: 14px 8px !important; }
      .email-header { padding: 22px 18px !important; }
      .email-brand { font-size: 22px !important; letter-spacing: 6px !important; }
      .email-body { padding: 24px 18px !important; }
      .email-footer { padding: 20px 18px !important; }
      .digest-img-cell,
      .digest-text-cell,
      .review-item-cell,
      .review-btn-cell {
        display: block !important;
        width: 100% !important;
        box-sizing: border-box !important;
      }
      .digest-img-cell {
        border-right: none !important;
        border-bottom: 1px solid ${PALETTE.border} !important;
        padding: 16px !important;
        text-align: center !important;
      }
      .digest-img {
        width: 100% !important;
        max-width: 240px !important;
        height: auto !important;
        max-height: 240px !important;
        margin: 0 auto !important;
      }
      .digest-text-cell {
        padding: 18px 18px 20px 18px !important;
      }
      .review-btn-cell {
        text-align: left !important;
        padding-top: 4px !important;
        padding-bottom: 14px !important;
      }
      .email-btn-full {
        display: block !important;
        width: 100% !important;
        box-sizing: border-box !important;
        text-align: center !important;
      }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${PALETTE.bgPrimary};font-family:'DM Sans',Arial,Helvetica,sans-serif;color:${PALETTE.textPrimary};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="email-outer" style="background-color:${PALETTE.bgPrimary};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:${PALETTE.bgElevated};border:1px solid ${PALETTE.border};">
          <tr>
            <td class="email-header" style="background-color:${PALETTE.bgDark};padding:28px 32px;border-bottom:4px solid ${PALETTE.accentSecondary};text-align:center;">
              <div class="email-brand" style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:500;letter-spacing:8px;color:${PALETTE.textInverse};">
                ${BRAND.name}
              </div>
              <div style="margin-top:6px;font-size:10px;letter-spacing:3px;text-transform:uppercase;color:${PALETTE.accentSecondary};">
                ATELIER · INTIMATES · VIRGIN HAIR
              </div>
            </td>
          </tr>
          <tr>
            <td class="email-body" style="padding:36px 32px;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td class="email-footer" style="background-color:${PALETTE.bgDark};padding:24px 32px;color:#B7AFA6;font-size:12px;line-height:1.6;">
              <div style="color:${PALETTE.textInverse};font-weight:600;letter-spacing:2px;font-size:11px;text-transform:uppercase;margin-bottom:8px;">
                ${BRAND.name} Client Concierge
              </div>
              <div>Questions about your order? Write to <a href="mailto:${BRAND.supportEmail}" style="color:#F7F4EF;text-decoration:underline;">${BRAND.supportEmail}</a></div>
              <div style="margin-top:10px;">
                <a href="${escapeHtml(appUrl)}/track" style="color:#F7F4EF;text-decoration:none;margin-right:16px;">Track Order</a>
                <a href="${escapeHtml(appUrl)}/shipping-policy" style="color:#B7AFA6;text-decoration:none;margin-right:16px;">Shipping</a>
                <a href="${escapeHtml(appUrl)}/returns-policy" style="color:#B7AFA6;text-decoration:none;">Returns</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface OrderConfirmationTemplateInput {
  orderNumber: string;
  customerName: string;
  currency: string;
  subtotal: string;
  shippingAmount: string;
  discountAmount: string;
  taxAmount: string;
  totalAmount: string;
  items: Array<{ title: string; variantLabel: string; quantity: number; lineTotal: string }>;
  shippingAddressLine: string;
  trackingUrl: string;
  isDemo?: boolean;
  appUrl?: string;
}

export function renderOrderConfirmationEmail(input: OrderConfirmationTemplateInput) {
  const rows = input.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid ${PALETTE.border};font-size:14px;">
          <strong style="color:${PALETTE.textPrimary};">${escapeHtml(item.title)}</strong>
          <div style="color:${PALETTE.textMuted};font-size:12px;margin-top:2px;">${escapeHtml(item.variantLabel)} × ${item.quantity}</div>
        </td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid ${PALETTE.border};font-size:14px;font-family:'Courier New',monospace;color:${PALETTE.textPrimary};">
          ${formatMoney(item.lineTotal, input.currency)}
        </td>
      </tr>`
    )
    .join("");

  const demoNotice = input.isDemo
    ? `<div style="background-color:${PALETTE.warningBg};border-left:3px solid ${PALETTE.warning};padding:10px 14px;margin-bottom:20px;font-size:12px;color:${PALETTE.warning};">
        <strong>SANDBOX / DEMO ORDER:</strong> No real payment was charged and no live supplier order will be placed.
      </div>`
    : "";

  const html = wrapEmailLayout({
    title: `Order Confirmed — ${input.orderNumber}`,
    preheader: `Thank you ${input.customerName}. Your TRAMÉA order ${input.orderNumber} is confirmed.`,
    appUrl: input.appUrl,
    bodyHtml: `
      ${demoNotice}
      <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${PALETTE.accentPrimary};margin-bottom:8px;">
        Order Confirmation
      </div>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:500;margin:0 0 12px 0;color:${PALETTE.textPrimary};">
        Thank you, ${escapeHtml(input.customerName)}.
      </h1>
      <p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        Your order <strong style="color:${PALETTE.textPrimary};font-family:'Courier New',monospace;">${escapeHtml(input.orderNumber)}</strong> has been received and confirmed. Our atelier is preparing your pieces for dispatch.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        ${rows}
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${PALETTE.bgSecondary};padding:16px;margin-bottom:24px;">
        <tr><td style="font-size:13px;color:${PALETTE.textMuted};padding:4px 0;">Subtotal</td><td align="right" style="font-size:13px;font-family:'Courier New',monospace;">${formatMoney(input.subtotal, input.currency)}</td></tr>
        <tr><td style="font-size:13px;color:${PALETTE.textMuted};padding:4px 0;">Shipping</td><td align="right" style="font-size:13px;font-family:'Courier New',monospace;">${formatMoney(input.shippingAmount, input.currency)}</td></tr>
        <tr><td style="font-size:13px;color:${PALETTE.textMuted};padding:4px 0;">Discount</td><td align="right" style="font-size:13px;font-family:'Courier New',monospace;">-${formatMoney(input.discountAmount, input.currency)}</td></tr>
        <tr><td style="font-size:13px;color:${PALETTE.textMuted};padding:4px 0;">Tax</td><td align="right" style="font-size:13px;font-family:'Courier New',monospace;">${formatMoney(input.taxAmount, input.currency)}</td></tr>
        <tr><td style="font-size:15px;font-weight:700;padding-top:10px;border-top:1px solid ${PALETTE.borderStrong};">Total</td><td align="right" style="font-size:15px;font-weight:700;font-family:'Courier New',monospace;padding-top:10px;border-top:1px solid ${PALETTE.borderStrong};">${formatMoney(input.totalAmount, input.currency)}</td></tr>
      </table>
      <div style="font-size:12px;color:${PALETTE.textMuted};margin-bottom:28px;">
        <strong style="color:${PALETTE.textPrimary};text-transform:uppercase;letter-spacing:1px;font-size:10px;">Delivery Destination</strong>
        <div style="margin-top:6px;">${escapeHtml(input.shippingAddressLine)}</div>
      </div>
      <a href="${escapeHtml(input.trackingUrl)}" style="display:inline-block;background-color:${PALETTE.accentPrimary};color:${PALETTE.textInverse};text-decoration:none;padding:14px 28px;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">
        Track Your Order
      </a>
    `,
  });

  return {
    subject: `Order Confirmed — ${input.orderNumber} | ${BRAND.name}`,
    html,
  };
}

export function renderShipmentTrackingEmail(input: {
  orderNumber: string;
  customerName: string;
  carrier: string;
  trackingNumber: string;
  statusLabel: string;
  trackingPageUrl: string;
  shippingAddressLine?: string;
  items?: Array<{ title: string; variantLabel: string; quantity: number }>;
  appUrl?: string;
}) {
  const itemsHtml =
    input.items && input.items.length > 0
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
          ${input.items
            .map(
              (item) => `<tr>
                <td style="padding:10px 0;border-bottom:1px solid ${PALETTE.border};font-size:13px;">
                  <strong style="color:${PALETTE.textPrimary};">${escapeHtml(item.title)}</strong>
                  <div style="color:${PALETTE.textMuted};font-size:12px;margin-top:2px;">${escapeHtml(item.variantLabel)} &times; ${item.quantity}</div>
                </td>
              </tr>`
            )
            .join("")}
        </table>`
      : "";

  const addressHtml = input.shippingAddressLine
    ? `<div style="font-size:12px;color:${PALETTE.textMuted};margin-bottom:24px;">
        <strong style="color:${PALETTE.textPrimary};text-transform:uppercase;letter-spacing:1px;font-size:10px;">Delivery Destination</strong>
        <div style="margin-top:6px;">${escapeHtml(input.shippingAddressLine)}</div>
      </div>`
    : "";

  const html = wrapEmailLayout({
    title: `Dispatch Update — ${input.orderNumber}`,
    preheader: `Your TRAMÉA parcel ${input.orderNumber} is now ${input.statusLabel}.`,
    appUrl: input.appUrl,
    bodyHtml: `
      <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${PALETTE.accentPrimary};margin-bottom:8px;">
        Shipment Update
      </div>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:500;margin:0 0 12px 0;">
        Your order is ${escapeHtml(input.statusLabel.toLowerCase())}, ${escapeHtml(input.customerName)}.
      </h1>
      <p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        Order <strong style="color:${PALETTE.textPrimary};font-family:'Courier New',monospace;">${escapeHtml(input.orderNumber)}</strong> status has updated to <strong>${escapeHtml(input.statusLabel)}</strong>.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${PALETTE.bgSecondary};border:1px solid ${PALETTE.border};padding:18px;margin-bottom:20px;">
        <tr><td style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${PALETTE.textMuted};">Carrier</td><td align="right" style="font-size:13px;font-weight:600;">${escapeHtml(input.carrier)}</td></tr>
        <tr><td style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${PALETTE.textMuted};padding-top:10px;">Tracking Number</td><td align="right" style="font-size:13px;font-family:'Courier New',monospace;padding-top:10px;">${escapeHtml(input.trackingNumber)}</td></tr>
      </table>
      ${itemsHtml}
      ${addressHtml}
      <a href="${escapeHtml(input.trackingPageUrl)}" style="display:inline-block;background-color:${PALETTE.bgDark};color:${PALETTE.textInverse};text-decoration:none;padding:14px 28px;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">
        View Live Journey
      </a>
    `,
  });

  return {
    subject: `Shipment Update: ${input.statusLabel} — ${input.orderNumber}`,
    html,
  };
}

export function renderReviewRequestEmail(input: {
  orderNumber: string;
  customerName: string;
  items: Array<{ title: string; variantLabel: string; reviewUrl: string }>;
  appUrl?: string;
}) {
  const itemBlocks = input.items
    .map(
      (item) => `
      <tr>
        <td class="review-item-cell" style="padding:14px 12px 14px 0;border-bottom:1px solid ${PALETTE.border};">
          <div style="font-size:14px;font-weight:600;color:${PALETTE.textPrimary};">${escapeHtml(item.title)}</div>
          <div style="font-size:12px;color:${PALETTE.textMuted};margin-top:2px;">${escapeHtml(item.variantLabel)}</div>
        </td>
        <td align="right" class="review-btn-cell" style="padding:14px 0;border-bottom:1px solid ${PALETTE.border};white-space:nowrap;">
          <a href="${escapeHtml(item.reviewUrl)}" style="display:inline-block;background-color:${PALETTE.accentPrimary};color:${PALETTE.textInverse};text-decoration:none;padding:9px 16px;font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;">
            Rate &amp; Review
          </a>
        </td>
      </tr>`
    )
    .join("");

  const html = wrapEmailLayout({
    title: `Share your thoughts — Order ${input.orderNumber}`,
    preheader: `We hope you love your TRAMÉA order ${input.orderNumber}. Leave a verified rating and review.`,
    appUrl: input.appUrl,
    bodyHtml: `
      <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${PALETTE.accentSecondary};margin-bottom:8px;">
        Verified Buyer Invitation
      </div>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:500;margin:0 0 12px 0;color:${PALETTE.textPrimary};">
        How are you enjoying your order, ${escapeHtml(input.customerName)}?
      </h1>
      <p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        Your order <strong style="color:${PALETTE.textPrimary};font-family:'Courier New',monospace;">${escapeHtml(input.orderNumber)}</strong> has been delivered. Only verified buyers can publish ratings and reviews — click a piece below to share your honest experience.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        ${itemBlocks}
      </table>
      <p style="font-size:12px;color:${PALETTE.textMuted};margin:0;">
        Sign in with the email address you used at checkout to post your verified review.
      </p>
    `,
  });

  return {
    subject: `Rate & Review Your Order — ${input.orderNumber} | ${BRAND.name}`,
    html,
  };
}

export function renderPasswordResetEmail(input: { name: string; resetUrl: string; appUrl?: string }) {
  const html = wrapEmailLayout({
    title: "Reset your TRAMÉA password",
    preheader: "Use this link to choose a new password for your TRAMÉA account.",
    appUrl: input.appUrl,
    bodyHtml: `
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:500;margin:0 0 12px 0;">
        Password reset request
      </h1>
      <p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        Hello ${escapeHtml(input.name)}, a password reset was requested for your account. This link expires in 60 minutes. If you did not request this, you can safely ignore this message.
      </p>
      <a href="${escapeHtml(input.resetUrl)}" style="display:inline-block;background-color:${PALETTE.accentPrimary};color:${PALETTE.textInverse};text-decoration:none;padding:14px 28px;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">
        Reset Password
      </a>
    `,
  });

  return {
    subject: `Reset your ${BRAND.name} password`,
    html,
  };
}

export function renderEmailOtpEmail(input: {
  name: string;
  otpCode: string;
  expiresMinutes?: number;
  appUrl?: string;
}) {
  const mins = input.expiresMinutes ?? 15;
  const spaced = input.otpCode.split("").join(" ");
  const html = wrapEmailLayout({
    title: "Verify your TRAMÉA email",
    preheader: `Your verification code is ${input.otpCode}. It expires in ${mins} minutes.`,
    appUrl: input.appUrl,
    bodyHtml: `
      <div style="font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:${PALETTE.accentPrimary};margin-bottom:10px;">
        Account Verification
      </div>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:500;margin:0 0 12px 0;">
        Confirm your email address
      </h1>
      <p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        Welcome to ${BRAND.name}, ${escapeHtml(input.name)}. Enter the 6-digit verification code below to confirm your email and unlock full client benefits.
      </p>
      <div style="background-color:${PALETTE.bgSecondary};border:1px solid ${PALETTE.borderStrong};padding:22px 24px;text-align:center;margin:0 0 24px 0;">
        <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:${PALETTE.textPrimary};">
          ${escapeHtml(spaced)}
        </div>
        <div style="margin-top:8px;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:${PALETTE.textMuted};">
          Expires in ${mins} minutes
        </div>
      </div>
      <p style="font-size:12px;line-height:1.6;color:${PALETTE.textMuted};margin:0;">
        If you did not create a ${BRAND.name} account, you can safely disregard this email.
      </p>
    `,
  });

  return {
    subject: `${input.otpCode} — Your ${BRAND.name} verification code`,
    html,
  };
}

export function renderNewProductEmail(input: {
  title: string;
  categoryName: string;
  price: string;
  currency?: string;
  imageUrl?: string | null;
  excerpt?: string;
  productUrl: string;
  unsubscribeUrl: string;
  appUrl?: string;
}) {
  const priceLabel = formatMoney(input.price, input.currency ?? "USD");
  const cleanExcerpt = (input.excerpt ?? "").trim().slice(0, 220);
  const imgBlock = input.imageUrl
    ? `<div style="margin:0 0 22px 0;background-color:${PALETTE.bgSecondary};border:1px solid ${PALETTE.border};text-align:center;">
         <img src="${escapeHtml(input.imageUrl)}" alt="${escapeHtml(input.title)}" style="max-width:100%;max-height:360px;display:block;margin:0 auto;" />
       </div>`
    : "";

  const html = wrapEmailLayout({
    title: `New Arrival: ${input.title}`,
    preheader: `Just added to ${input.categoryName} at ${priceLabel}.`,
    appUrl: input.appUrl,
    bodyHtml: `
      <div style="font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:${PALETTE.accentPrimary};margin-bottom:8px;">
        New Arrival · ${escapeHtml(input.categoryName)}
      </div>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:500;margin:0 0 16px 0;line-height:1.2;">
        ${escapeHtml(input.title)}
      </h1>
      ${imgBlock}
      <p style="font-family:Arial,Helvetica,sans-serif;font-size:18px;font-weight:600;color:${PALETTE.textPrimary};margin:0 0 12px 0;">
        From ${escapeHtml(priceLabel)}
      </p>
      ${cleanExcerpt ? `<p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 24px 0;">${escapeHtml(cleanExcerpt)}${input.excerpt && input.excerpt.length > 220 ? "..." : ""}</p>` : ""}
      <a class="email-btn-full" href="${escapeHtml(input.productUrl)}" style="display:inline-block;background-color:${PALETTE.bgDark};color:${PALETTE.textInverse};text-decoration:none;padding:14px 30px;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">
        Explore Piece
      </a>
      <p style="margin:28px 0 0 0;padding-top:16px;border-top:1px solid ${PALETTE.border};font-size:11px;color:${PALETTE.textMuted};">
        You received this dispatch because you subscribed to new listing alerts.
        <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${PALETTE.textPrimary};text-decoration:underline;">Unsubscribe</a>.
      </p>
    `,
  });

  return {
    subject: `New Arrival: ${input.title} | ${BRAND.name}`,
    html,
  };
}

export interface NewProductDigestItem {
  title: string;
  categoryName: string;
  price: string;
  currency?: string;
  imageUrl?: string | null;
  productUrl: string;
}

export function renderNewProductsDigestEmail(input: {
  totalNewCount: number;
  items: NewProductDigestItem[];
  shopUrl: string;
  unsubscribeUrl: string;
  appUrl?: string;
}) {
  const topItems = input.items.slice(0, 3);
  const cardsHtml = topItems
    .map((item, idx) => {
      const priceLabel = formatMoney(item.price, item.currency ?? "USD");
      const imgCell = item.imageUrl
        ? `<td class="digest-img-cell" width="144" valign="middle" style="width:144px;padding:16px;background-color:${PALETTE.bgSecondary};border-right:1px solid ${PALETTE.border};">
             <a href="${escapeHtml(item.productUrl)}" style="text-decoration:none;display:block;">
               <img class="digest-img" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" width="112" style="width:112px;max-width:112px;height:132px;object-fit:contain;background-color:#FFFFFF;display:block;border:1px solid ${PALETTE.border};" />
             </a>
           </td>`
        : "";
      const badge =
        idx === 0
          ? `<span style="display:inline-block;background-color:${PALETTE.accentPrimary};color:${PALETTE.textInverse};padding:3px 7px;font-size:9px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;margin-left:8px;vertical-align:middle;">Best Price</span>`
          : "";
      return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px 0;border:1px solid ${PALETTE.border};background-color:${PALETTE.bgElevated};border-collapse:collapse;">
        <tr>
          ${imgCell}
          <td class="digest-text-cell" valign="middle" style="padding:18px 20px 18px ${item.imageUrl ? "22px" : "20px"};">
            <div style="font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${PALETTE.accentSecondary};margin-bottom:8px;line-height:1.4;">
              ${escapeHtml(item.categoryName)}${badge}
            </div>
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:400;line-height:1.35;color:${PALETTE.textPrimary};margin-bottom:10px;">
              ${escapeHtml(item.title)}
            </div>
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:600;color:${PALETTE.textPrimary};margin-bottom:14px;">
              From ${escapeHtml(priceLabel)}
            </div>
            <a class="email-btn-full" href="${escapeHtml(item.productUrl)}" style="display:inline-block;border:1px solid ${PALETTE.bgDark};color:${PALETTE.textPrimary};text-decoration:none;padding:9px 18px;font-size:10px;font-weight:600;letter-spacing:1.6px;text-transform:uppercase;">
              View Piece
            </a>
          </td>
        </tr>
      </table>`;
    })
    .join("");

  const lowestPriceItem = topItems[0];
  const lowestPriceText = lowestPriceItem
    ? ` starting from ${formatMoney(lowestPriceItem.price, lowestPriceItem.currency ?? "USD")}`
    : "";

  const html = wrapEmailLayout({
    title: `${input.totalNewCount} New Arrivals — Best-Priced Picks`,
    preheader: `${input.totalNewCount} new pieces just arrived${lowestPriceText}. See our ${topItems.length} best-priced picks inside.`,
    appUrl: input.appUrl,
    bodyHtml: `
      <div style="font-size:10px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:${PALETTE.accentPrimary};margin-bottom:8px;">
        New Arrivals &middot; ${input.totalNewCount} Pieces Added
      </div>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:500;margin:0 0 12px 0;line-height:1.2;color:${PALETTE.textPrimary};">
        Our best-priced new picks.
      </h1>
      <p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 22px 0;">
        ${input.totalNewCount} new pieces have just joined the collection. Rather than cluttering your inbox, here are the ${topItems.length} best-priced highlights from this drop.
      </p>
      ${cardsHtml}
      <div style="margin-top:24px;">
        <a class="email-btn-full" href="${escapeHtml(input.shopUrl)}" style="display:inline-block;background-color:${PALETTE.bgDark};color:${PALETTE.textInverse};text-decoration:none;padding:14px 28px;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">
          Explore All New Arrivals
        </a>
      </div>
      <p style="margin:28px 0 0 0;padding-top:16px;border-top:1px solid ${PALETTE.border};font-size:11px;line-height:1.6;color:${PALETTE.textMuted};">
        You received this summary digest because you subscribed to new listing alerts.
        <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${PALETTE.textPrimary};text-decoration:underline;">Unsubscribe</a>.
      </p>
    `,
  });

  return {
    subject: `${input.totalNewCount} New Arrivals — Best-Priced Picks Inside | ${BRAND.name}`,
    html,
  };
}

export function renderNewsletterWelcomeEmail(input: {
  unsubscribeUrl: string;
  shopUrl: string;
  appUrl?: string;
}) {
  const html = wrapEmailLayout({
    title: `Welcome to ${BRAND.name} Updates`,
    preheader: "Your subscription is confirmed. You'll receive quiet alerts whenever new arrivals launch.",
    appUrl: input.appUrl,
    bodyHtml: `
      <div style="font-size:10px;font-weight:500;letter-spacing:2.5px;text-transform:uppercase;color:${PALETTE.accentSecondary};margin-bottom:10px;">
        Subscription Confirmed
      </div>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:400;margin:0 0 14px 0;color:${PALETTE.textPrimary};">
        Welcome to the inner circle.
      </h1>
      <p style="font-size:14px;line-height:1.7;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        Thank you for subscribing to ${BRAND.name}. You will be among the first to hear when new ready-to-wear silhouettes, silk intimates, virgin human hair, jewelry, and accessories arrive.
      </p>
      <a href="${escapeHtml(input.shopUrl)}" style="display:inline-block;background-color:${PALETTE.bgDark};color:${PALETTE.textInverse};text-decoration:none;padding:13px 28px;font-size:11px;font-weight:500;letter-spacing:2px;text-transform:uppercase;">
        Explore New Arrivals
      </a>
      <p style="margin:28px 0 0 0;padding-top:16px;border-top:1px solid ${PALETTE.border};font-size:11px;line-height:1.6;color:${PALETTE.textMuted};">
        Prefer not to receive new listing alerts? You can
        <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${PALETTE.textPrimary};text-decoration:underline;">unsubscribe in one click</a>
        at any time.
      </p>
    `,
  });

  return {
    subject: `You're subscribed — ${BRAND.name} Updates`,
    html,
  };
}

export function renderUnsubscribeLinkEmail(input: {
  unsubscribeUrl: string;
  appUrl?: string;
}) {
  const html = wrapEmailLayout({
    title: `Manage your ${BRAND.name} subscription`,
    preheader: "Confirm unsubscribing from TRAMÉA newsletter emails.",
    appUrl: input.appUrl,
    bodyHtml: `
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:400;margin:0 0 12px 0;color:${PALETTE.textPrimary};">
        Confirm unsubscribe
      </h1>
      <p style="font-size:14px;line-height:1.7;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        We received a request to stop sending ${BRAND.name} new arrival emails to this address. Click the button below to unsubscribe immediately.
      </p>
      <a href="${escapeHtml(input.unsubscribeUrl)}" style="display:inline-block;background-color:${PALETTE.accentPrimary};color:${PALETTE.textInverse};text-decoration:none;padding:13px 28px;font-size:11px;font-weight:500;letter-spacing:2px;text-transform:uppercase;">
        Unsubscribe Now
      </a>
      <p style="margin:20px 0 0 0;font-size:12px;color:${PALETTE.textMuted};">
        If you did not request this, simply ignore this email and you will remain subscribed.
      </p>
    `,
  });

  return {
    subject: `Manage your ${BRAND.name} newsletter subscription`,
    html,
  };
}

export function renderAdminAlertEmail(input: { title: string; message: string; adminUrl: string }) {
  const html = wrapEmailLayout({
    title: input.title,
    preheader: input.message,
    appUrl: input.adminUrl,
    bodyHtml: `
      <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${PALETTE.error};margin-bottom:8px;">
        Miterline Operations Alert
      </div>
      <h1 style="font-family:Arial,sans-serif;font-size:22px;font-weight:700;margin:0 0 12px 0;">
        ${escapeHtml(input.title)}
      </h1>
      <p style="font-size:14px;line-height:1.65;color:${PALETTE.textMuted};margin:0 0 24px 0;">
        ${escapeHtml(input.message)}
      </p>
      <a href="${escapeHtml(input.adminUrl)}" style="display:inline-block;background-color:${PALETTE.bgDark};color:${PALETTE.textInverse};text-decoration:none;padding:12px 24px;font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;">
        Open Operations Console
      </a>
    `,
  });

  return {
    subject: `[Miterline Alert] ${input.title}`,
    html,
  };
}
