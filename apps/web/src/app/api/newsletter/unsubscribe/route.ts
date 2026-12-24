import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { verifyUnsubscribeSignature } from "@/lib/newsletter-alerts";

function renderPage(title: string, body: string, status = 200) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${title} | TRAMÉA</title></head>
<body style="margin:0;padding:48px 16px;background:#f7f4ef;color:#161311;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #d6cec2;padding:36px;">
    <p style="margin:0 0 8px 0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a83823;font-weight:700;">TRAMÉA</p>
    <h1 style="margin:0 0 12px 0;font-family:Georgia,serif;font-weight:500;font-size:28px;">${title}</h1>
    <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#635a52;">${body}</p>
    <a href="/" style="display:inline-block;background:#161311;color:#f7f4ef;text-decoration:none;padding:12px 24px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;">Return to Storefront</a>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const email = (url.searchParams.get("email") ?? "").trim().toLowerCase();
  const sig = url.searchParams.get("sig") ?? "";

  if (!verifyUnsubscribeSignature(email, sig)) {
    return renderPage(
      "Invalid link",
      "This unsubscribe link is invalid or incomplete. Please use the latest link from your email.",
      400
    );
  }

  try {
    await db.newsletterSubscriber.deleteMany({ where: { email } });
    return renderPage(
      "Unsubscribed",
      `You have been removed from TRAMÉA new listing alerts for ${email}. You can rejoin anytime from the storefront.`
    );
  } catch {
    return renderPage("Something went wrong", "We could not update your subscription right now. Please try again later.", 500);
  }
}
