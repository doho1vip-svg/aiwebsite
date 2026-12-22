import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getProductBySku, products } from "./catalog";
import { createSandboxOrder, isPublicSandboxPilot, sandboxConfig, sandboxOrderStatus, sandboxPilot, sandboxWebhook } from "./paypal-sandbox";

const sku = products.find((product) => product.variants.length && !product.dobaPreview)!.variants[0].sku;
const cart = { lines: [{ sku, quantity: 2 }] };
let folder: string;
let config: NonNullable<ReturnType<typeof sandboxConfig>>;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "pennywoot-paypal-"));
  config = { clientId: "sandbox-id", secret: "sandbox-secret", merchantId: "MERCHANT", webhookId: "WH-TEST",
    file: join(folder, "ledger.sqlite3") };
});
afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(folder, { recursive: true, force: true });
});

function model() {
  let unit: { reference_id: string; amount: { currency_code: string; value: string }; payee: { merchant_id: string } };
  let captured = false;
  let calls = 0;
  let creates = 0;
  let loseResponse = false;
  let wrongAmount = false;
  let verified = true;
  const order = () => ({
    id: "ORDER123", intent: "CAPTURE", status: captured ? "COMPLETED" : "APPROVED",
    purchase_units: [{ ...unit, ...(captured ? { payments: { captures: [{
      id: "CAPTURE123", status: "COMPLETED", amount: wrongAmount ? { ...unit.amount, value: "0.01" } : unit.amount,
    }] } } : {}) }],
  });
  vi.stubGlobal("fetch", async (url: string, opts: RequestInit) => {
    expect(url.startsWith("https://api-m.sandbox.paypal.com/")).toBe(true);
    if (url.endsWith("/oauth2/token")) return Response.json({ access_token: "fake" });
    if (url.endsWith("/verify-webhook-signature")) return Response.json({ verification_status: verified ? "SUCCESS" : "FAILURE" });
    if (url.endsWith("/capture")) {
      expect(new Headers(opts.headers).get("PayPal-Request-Id")).toMatch(/^[a-z0-9-]+$/);
      calls++;
      captured = true;
      if (loseResponse) throw new Error("Network timeout after capture");
    } else if (opts.method === "POST") {
      creates++;
      expect(new Headers(opts.headers).get("PayPal-Request-Id")).toMatch(/^[a-z0-9-]+$/);
      unit = JSON.parse(String(opts.body)).purchase_units[0];
    }
    return Response.json(order());
  });
  return { captureCalls: () => calls, createCalls: () => creates, lose: () => { loseResponse = true; },
    changeAmount: () => { wrongAmount = true; }, restoreAmount: () => { wrongAmount = false; },
    declineSignature: () => { verified = false; }, restoreSignature: () => { verified = true; } };
}

describe("PayPal Sandbox", () => {
  it("defaults to off and stays off on Render", () => {
    expect(sandboxConfig({})).toBeUndefined();
    expect(sandboxConfig({ RENDER: "true", PAYPAL_SANDBOX_ENABLED: "true",
      PAYPAL_SANDBOX_CLIENT_ID: "x", PAYPAL_SANDBOX_CLIENT_SECRET: "y", PAYPAL_SANDBOX_MERCHANT_ID: "z" })).toBeUndefined();
  });

  it("enables only the one-item public pilot when Render and merchant configuration opt in", async () => {
    const env = { RENDER: "true", PAYPAL_SANDBOX_PUBLIC_PILOT: "true", PAYPAL_SANDBOX_ENABLED: "true",
      PAYPAL_SANDBOX_CLIENT_ID: "x", PAYPAL_SANDBOX_CLIENT_SECRET: "y", PAYPAL_SANDBOX_MERCHANT_ID: "z" };
    expect(sandboxConfig(env)).toMatchObject({ publicPilot: true });
    expect(isPublicSandboxPilot("pennywoot.com", env)).toBe(true);
    expect(isPublicSandboxPilot("other.onrender.com", env)).toBe(false);
    const remote = model();
    const pilot = { ...config, publicPilot: true };
    await expect(createSandboxOrder(pilot, randomUUID(), cart)).rejects.toMatchObject({ code: "invalid_sandbox_pilot_cart" });
    await expect(createSandboxOrder(pilot, randomUUID(), { lines: [{ sku: sandboxPilot.sku, quantity: 2 }] }))
      .rejects.toMatchObject({ code: "invalid_sandbox_pilot_cart" });
    expect(remote.createCalls()).toBe(0);
    await expect(createSandboxOrder(pilot, randomUUID(), { lines: [{ sku: sandboxPilot.sku, quantity: 1 }] }))
      .resolves.toMatchObject({ status: "created" });
  });

  it("captures only the pilot chair and saves the test order and catalog price", async () => {
    const remote = model();
    const key = randomUUID();
    const item = getProductBySku(sandboxPilot.sku)!.product;
    expect(item.dobaPreview?.itemNumber).toBe("D01027R32W6");
    const order = await createSandboxOrder(config, key, { lines: [{ sku: sandboxPilot.sku, quantity: 1 }] });
    await expect(sandboxOrderStatus(config, key, order.id, true)).resolves.toMatchObject({ status: "completed" });
    const store = new DatabaseSync(config.file, { readOnly: true });
    try {
      const saved = store.prepare("SELECT snapshot, total, status, capture_id FROM paypal_orders").all();
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({ total: item.price, status: "completed", capture_id: "CAPTURE123" });
      expect(JSON.parse(String(saved[0].snapshot))).toEqual([
        { sku: sandboxPilot.sku, title: item.name, unitPrice: item.price, quantity: 1 },
      ]);
      expect(remote.captureCalls()).toBe(1);
    } finally {
      store.close();
    }
  });

  it("persists the order and prevents duplicate captures and amount tampering", async () => {
    const remote = model();
    const key = randomUUID();
    await expect(createSandboxOrder(config, key, { ...cart, total: "0.01" })).rejects.toMatchObject({ status: 422 });
    expect(await createSandboxOrder(config, key, cart)).toMatchObject({ id: "ORDER123", status: "created" });
    await createSandboxOrder(config, key, cart);
    expect(remote.createCalls()).toBe(1);
    await expect(sandboxOrderStatus(config, randomUUID(), "ORDER123", true)).rejects.toMatchObject({ status: 404 });
    expect((await sandboxOrderStatus(config, key, "ORDER123", true)).status).toBe("completed");
    expect((await sandboxOrderStatus(config, key, "ORDER123", true)).status).toBe("completed");
    expect(remote.captureCalls()).toBe(1);
  });

  it("reconciles an uncertain capture without sending another capture", async () => {
    const remote = model();
    const key = randomUUID();
    await createSandboxOrder(config, key, cart);
    remote.lose();
    await expect(sandboxOrderStatus(config, key, "ORDER123", true)).rejects.toMatchObject({ status: 503 });
    expect((await sandboxOrderStatus(config, key, "ORDER123", false)).status).toBe("completed");
    expect(remote.captureCalls()).toBe(1);
  });

  it("rejects invalid signatures and refuses mismatched capture totals", async () => {
    const remote = model();
    const key = randomUUID();
    await createSandboxOrder(config, key, cart);
    remote.changeAmount();
    await expect(sandboxOrderStatus(config, key, "ORDER123", true)).rejects.toMatchObject({ code: "paypal_capture_mismatch" });
    const request = new Request("https://sandbox.example/webhook", { headers: Object.fromEntries(
      ["auth-algo", "cert-url", "transmission-id", "transmission-sig", "transmission-time"].map(key => ["paypal-" + key, "test"]),
    ) });
    const event = { id: "WH-1", event_type: "PAYMENT.CAPTURE.COMPLETED", resource: {
      id: "CAPTURE123", supplementary_data: { related_ids: { order_id: "ORDER123" } },
    } };
    remote.declineSignature();
    await expect(sandboxWebhook(config, request, event)).rejects.toMatchObject({ code: "invalid_paypal_signature" });
    remote.restoreAmount();
    remote.restoreSignature();
    await sandboxWebhook(config, request, event);
    await sandboxWebhook(config, request, event);
    expect((await sandboxOrderStatus(config, key, "ORDER123", false)).status).toBe("completed");
    expect(remote.captureCalls()).toBe(1);
  });
});
