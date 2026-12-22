import { expect, test } from "@playwright/test";

test.describe("TRAMÉA & Miterline Full E2E Customer → Admin → Tracking Flow", () => {
  test("customer shops, selects variant, checks out in sandbox mode, admin approves & syncs tracking", async ({ page }) => {
    // 1. Homepage
    await page.goto("/");
    await expect(page.getByText("TRAMÉA").first()).toBeVisible();
    await expect(page.getByText("Shop by Category")).toBeVisible();

    // 2. Browse catalog & open product detail
    await page.goto("/product/sable-belted-trench-dress");
    await expect(page.getByRole("heading", { name: "Sable Belted Trench Dress" })).toBeVisible();

    // 3. Select colour & size variant
    await page.getByRole("button", { name: "Cinnabar" }).click();
    await page.getByRole("button", { name: "M", exact: true }).click();

    // 4. Add to bag
    await page.getByRole("button", { name: "Add to Bag" }).click();
    await expect(page.getByRole("dialog", { name: "Shopping bag" })).toBeVisible();

    // 5. Checkout using Demo Sandbox Checkout
    await page.getByRole("link", { name: "Checkout" }).click();
    await page.getByLabel(/Full Name/i).fill("E2E Test Shopper");
    await page.getByLabel(/^Email/i).fill("e2e@tramea.example");
    await page.getByLabel(/Phone/i).fill("+2348000000111");
    await page.getByLabel(/Street Address/i).fill("42 Admiralty Way");
    await page.getByLabel(/City/i).fill("Lagos");
    await page.getByLabel(/State/i).fill("Lagos");
    await page.getByRole("button", { name: /Complete Test Order/i }).click();

    // 6-7. Payment verified server-side & order created
    await expect(page.getByText(/Payment Verified/i)).toBeVisible({ timeout: 15_000 });
    const orderNumText = await page.locator("p.font-mono.text-lg").textContent();
    const orderNumber = (orderNumText ?? "").trim();
    expect(orderNumber).toMatch(/^ORD-/);

    // 8. Admin login & approve supplier order
    await page.goto("/login?next=/admin/supplier-orders");
    await page.locator('input[type="email"]').fill("admin@tramea.example");
    await page.locator('input[type="password"]').fill("TrameaAdmin!2026");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL("**/admin/supplier-orders");

    const row = page.locator("tr", { hasText: orderNumber });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Approve" }).click();

    // 9. Submit to Mock supplier
    await expect(row.getByRole("button", { name: "Submit (Mock)" })).toBeVisible();
    await row.getByRole("button", { name: "Submit (Mock)" }).click();

    // 10. Sync tracking from mock supplier
    await expect(row.getByRole("button", { name: "Sync Tracking" })).toBeVisible();
    await row.getByRole("button", { name: "Sync Tracking" }).click();
    await expect(row.getByText(/TRM-EX-/)).toBeVisible();

    // 11. Customer sees tracking information (no supplier secrets leaked)
    await page.goto(`/track?order=${encodeURIComponent(orderNumber)}`);
    await page.getByRole("button", { name: "Track" }).click();
    await expect(page.getByText(/TRM-EX-/)).toBeVisible();
    await expect(page.getByText(/MOCK_CARRIER|DEMO-EXT-/i)).toHaveCount(0);
  });
});
