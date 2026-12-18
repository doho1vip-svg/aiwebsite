import { expect, test } from "@playwright/test";

test("home renders key content and remains noindex in demo mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "pennywoot home" })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "pennywoot home" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gear up for the outdoors.");
  await expect(page.locator(".hero-visual img")).toHaveJSProperty("complete", true);
  expect(await page.locator(".hero-visual img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: "Explore camping gear" })).toHaveAttribute("href", "/categories/camping-hiking");
  await expect(page.locator(".product-card")).toHaveCount(8);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
});

test("mobile home has no horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  await page.getByRole("button", { name: /Open cart/ }).click();
  await expect(page.getByRole("dialog", { name: /Your selection/ })).toBeVisible();
});

test("search leads to a complete server-rendered product detail page", async ({ page }) => {
  await page.goto("/search?q=adhesive%20cable");
  await expect(page.locator(".product-card")).toHaveCount(1);
  await page.getByRole("link", { name: /View specifications/ }).click();
  await expect(page).toHaveURL(/\/products\/desk-cable-management-kit/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Desk Cable Management Kit");
  await expect(page.getByRole("heading", { name: "Specifications" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Limitations to know" })).toBeVisible();
  await expect(page.getByText("Data status: synthetic demo.")).toBeVisible();
  const productJsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(productJsonLd.some((text) => text.includes('"@type":"Product"'))).toBe(true);
});

for (const demo of [
  { name: "synthetic product", path: "/products/packing-cube-set" },
  { name: "Doba preview", path: "/categories/camping-hiking", itemNumber: "D01027R32W6" },
]) {
  test(`${demo.name} completes mock checkout with fictitious data`, async ({ page }) => {
    if (demo.itemNumber) {
      const testPhoto = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aSx0AAAAASUVORK5CYII=",
        "base64",
      );
      await page.route("https://image.doba.com/**", (route) =>
        route.fulfill({ contentType: "image/png", body: testPhoto }),
      );
    }
    await page.goto(demo.path);
    if (demo.itemNumber) {
      await expect(page.locator(".product-card")).toHaveCount(7);
      await expect(page.locator(".product-card img.supplier-product-photo")).toHaveCount(7);
      const chairPhoto = await page.locator(".product-card").filter({ hasText: "VEVOR Two-Person Camping Chair" })
        .locator("img.supplier-product-photo").getAttribute("src");
      expect(chairPhoto).toMatch(/^https:\/\/image\.doba\.com\//);
      await page.getByRole("link", { name: "VEVOR Two-Person Camping Chair", exact: true }).click();
      const gallery = page.getByRole("region", { name: "Product photos" });
      const currentPhoto = gallery.locator("img.supplier-product-photo");
      const secondPhoto = gallery.getByRole("button", { name: "Show photo 2", exact: true });
      await expect(secondPhoto).toBeVisible();
      const photoCount = await gallery.getByRole("button", { name: /^Show photo \d+$/ }).count();
      expect(photoCount).toBeGreaterThan(1);
      await expect(currentPhoto).toHaveAttribute("src", chairPhoto!);
      const secondSrc = await secondPhoto.locator("img").getAttribute("src");
      expect(secondSrc).not.toBe(chairPhoto);
      await secondPhoto.click();
      await expect(secondPhoto).toHaveAttribute("aria-pressed", "true");
      await expect(currentPhoto).toHaveAttribute("src", secondSrc!);
      await secondPhoto.press("ArrowLeft");
      await expect(currentPhoto).toHaveAttribute("src", chairPhoto!);
      await gallery.getByRole("button", { name: "Previous photo" }).click();
      await expect(gallery.getByText(`Photo ${photoCount} of ${photoCount}`)).toBeVisible();
      await gallery.getByRole("button", { name: "Next photo" }).click();
      await expect(currentPhoto).toHaveAttribute("src", chairPhoto!);
      await expect(page.getByText("Listed ship-from: United States")).toBeVisible();
      await expect(page.getByText("Test checkout price · USD")).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    }
    await page.getByRole("button", { name: /Add sample to cart/ }).click();
    const dialog = page.getByRole("dialog", { name: /Your selection/ });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("link", { name: /Continue to mock checkout/ }).click();
    await expect(page).toHaveURL(/\/checkout/);

    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("First name").fill("Test");
    await page.getByLabel("Last name").fill("Person");
    await page.getByLabel("Address line 1").fill("123 Example Street");
    await page.getByLabel("City").fill("Los Angeles");
    await page.getByLabel("State (2 letters)").fill("CA");
    await page.getByLabel("ZIP code").fill("90001");
    await page.getByRole("checkbox").check();
    const receipt = page.waitForResponse((response) => response.url().endsWith("/api/v1/storefront/checkout"));
    await page.getByRole("button", { name: "Complete mock checkout" }).click();

    await expect(page.getByRole("heading", { name: "Demo order created." })).toBeVisible();
    await expect(page.getByText(/No payment was taken/)).toBeVisible();
    await expect(page.locator(".order-number")).toHaveText(/^DEMO-\d{8}-[A-F0-9]{8}$/);
    const { data } = await (await receipt).json();
    expect(data).toMatchObject({ payment_status: "not_charged", fulfillment_status: "not_submitted" });
    if (demo.itemNumber) {
      expect(data.doba_simulation).toMatchObject({
        mode: "mock",
        items: [{ item_number: demo.itemNumber, quantity: 1, ship_from: "US" }],
      });
      expect(data.amounts).toMatchObject({ subtotal: "10.00", shipping: null, total: null });
      await expect(page.getByRole("heading", { name: "Doba fulfillment simulation" })).toBeVisible();
      await expect(page.getByText("Delivery simulated")).toBeVisible();
    } else {
      expect(data.doba_simulation).toBeUndefined();
    }
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your demo cart is empty" })).toBeVisible();
  });
}

test("checkout API replays an idempotent response and rejects changed payload reuse", async ({ request }) => {
  const key = `e2e-${crypto.randomUUID()}`;
  const payload = {
    lines: [{ sku: "DEMO-KIT-001-NAT", quantity: 1 }],
    email: "api-test@example.com",
    firstName: "Api",
    lastName: "Test",
    address1: "456 Example Ave",
    address2: "",
    city: "Los Angeles",
    state: "CA",
    postalCode: "90001",
    country: "US",
    paymentProvider: "mock",
    demoAcknowledged: true,
  };
  const first = await request.post("/api/v1/storefront/checkout", { headers: { "Idempotency-Key": key }, data: payload });
  expect(first.status()).toBe(201);
  const firstBody = await first.json();
  expect(firstBody.data.amounts.subtotal).toBe("34.99");

  const replay = await request.post("/api/v1/storefront/checkout", { headers: { "Idempotency-Key": key }, data: payload });
  expect(replay.status()).toBe(200);
  expect(replay.headers()["idempotent-replayed"]).toBe("true");
  const replayBody = await replay.json();
  expect(replayBody.data.order_number).toBe(firstBody.data.order_number);

  const conflict = await request.post("/api/v1/storefront/checkout", {
    headers: { "Idempotency-Key": key },
    data: { ...payload, email: "changed@example.com" },
  });
  expect(conflict.status()).toBe(409);
});

test("SEO and health endpoints reflect demo safeguards", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Disallow: /");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).not.toContain("/products/");

  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok", mode: "development-demo" });

  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toContain("synthetic");
});

test("unknown URLs return a helpful 404", async ({ page }) => {
  const response = await page.goto("/products/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nothing on this shelf");
});
