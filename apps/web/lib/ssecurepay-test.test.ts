import { createHmac, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cartSubtotal, resolveCartLines } from "./cart";
import { createSsecurepayOrder, receiveSsecurepayPayment, reconcileSsecurepayOrder, ssecurepaySignature, ssecurepayTestConfig } from "./ssecurepay-test";

const host = "sandbox.pennywoot.com";
const settings = {
  RENDER: "true", RENDER_EXTERNAL_HOSTNAME: "pennywoot-sandbox.onrender.com",
  SSECUREPAY_TEST_ENABLED: "true", SSECUREPAY_TEST_API_ORIGIN: "https://sandbox-api.ssecurepay.com",
  SSECUREPAY_TEST_SHOP_ORIGIN: `https://${host}`, SSECUREPAY_TEST_PAYMENT_ORIGIN: "https://pay.example.test",
  SSECUREPAY_TEST_APP_ID: "APP_TEST", SSECUREPAY_TEST_API_KEY: "fixture-key",
  SSECUREPAY_TEST_GROUP_KEY: "fixture-group", SSECUREPAY_TEST_PLATFORM: "fixture-platform",
};
const line = { sku: "DEMO-KIT-001-NAT", quantity: 2 };
const expectedAmount = cartSubtotal(resolveCartLines([line]));
let dir: string;
let config: NonNullable<ReturnType<typeof ssecurepayTestConfig>>;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "pennywoot-ssecurepay-"));
  config = ssecurepayTestConfig(host, { ...settings, SSECUREPAY_TEST_DB: join(dir, "storage", "ledger.sqlite3") })!;
});
afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(dir, { recursive: true, force: true });
});

it("requires a complete test configuration and an explicitly enabled sandbox", () => {
  expect(ssecurepayTestConfig(host, {})).toBeUndefined();
  expect(ssecurepayTestConfig(host, settings)).toMatchObject({ shop: `https://${host}` });
  expect(ssecurepayTestConfig(host, { ...settings, SSECUREPAY_TEST_ENABLED: "false" })).toBeUndefined();
  expect(ssecurepayTestConfig(host, { ...settings, SSECUREPAY_TEST_PAYMENT_ORIGIN: "http://example.test" })).toBeUndefined();
  expect(ssecurepayTestConfig(host, { ...settings, SSECUREPAY_TEST_PLATFORM: "" })).toBeUndefined();
  expect(ssecurepayTestConfig(host, { ...settings, SSECUREPAY_TEST_API_ORIGIN: "https://api.example.test" })).toBeUndefined();
  expect(ssecurepayTestConfig(host, { ...settings, SSECUREPAY_TEST_SHOP_ORIGIN: "https://pennywoot.com" })).toBeUndefined();
});

it("rejects local and production services even with the sandbox request host", () => {
  expect(ssecurepayTestConfig(host, { ...settings, RENDER: undefined })).toBeUndefined();
  expect(ssecurepayTestConfig(host, { ...settings, RENDER_EXTERNAL_HOSTNAME: undefined })).toBeUndefined();
  expect(ssecurepayTestConfig(host, { ...settings, RENDER_EXTERNAL_HOSTNAME: "northline-market-t445.onrender.com" })).toBeUndefined();
});

it.each([null, "localhost:3000", "pennywoot.com", "pennywoot-sandbox.onrender.com", "sandbox.pennywoot.com.example.test"])(
  "rejects requests for host %s even on the sandbox service",
  (otherHost) => {
    expect(ssecurepayTestConfig(otherHost, settings)).toBeUndefined();
  },
);

it("signs recursively sorted objects while preserving list order and Unicode", () => {
  const expected = createHmac("sha256", "fixture-key")
    .update('APP_TEST\n1797000000\nnonce\n{"a":[{"a":"中文/路径","z":1},0],"b":null}').digest("hex");
  expect(ssecurepaySignature(config, "1797000000", "nonce", { b: null, a: [{ z: 1, a: "中文/路径" }, 0] })).toBe(expected);
});

function fixture(version: 1 | 2 = 2) {
  let merchantOrder = "";
  let calls = 0;
  let failCreate = false;
  let payOrigin = config.payment;
  let paidAmount = expectedAmount;
  const orderType = version === 1 ? {} : { order_type: "single" };
  const fetchMock = vi.fn(async (url: string, request: RequestInit) => {
    const { sign, ...body } = JSON.parse(String(request.body));
    const headers = new Headers(request.headers);
    expect(sign).toBe(ssecurepaySignature(config, headers.get("timestamp")!, headers.get("x-nonce")!, body));
    if (url === config.api + "/api/order/create") {
      calls++;
      expect(body).toMatchObject({ amount: expectedAmount, subtotal: expectedAmount, currency: "USD",
        send_mail: "N", items: [{ product_sku: line.sku, quantity: line.quantity }] });
      merchantOrder = body.merchant_order_no;
      if (failCreate) throw new Error("response lost");
      return Response.json({ code: 0, data: { ...orderType, order_no: "TEST1", status: "pending",
        converted_currency: "USD", converted_amount: expectedAmount, payment_url: payOrigin + "/payment/test" } });
    }
    expect(url).toBe(config.api + "/api/order/query");
    expect(body.merchant_order_no).toBe(merchantOrder);
    return Response.json({ code: 0, data: { ...orderType, order_no: "TEST1", merchant_order_no: merchantOrder,
      currency: "USD", amount: paidAmount, converted_currency: "USD", converted_amount: paidAmount,
      order_status: "pending_settlement", payment_status: "paid", paid_at: "2026-12-01T12:00:00Z" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls: () => calls, merchantOrder: () => merchantOrder, loseResponse: () => { failCreate = true; },
    wrongAmount: () => { paidAmount = "0.01"; }, wrongOrigin: () => { payOrigin = "https://other.example.test"; } };
}

it("creates one pending test order at the server price, and requires matching order and amount to confirm payment", async () => {
  const provider = fixture();
  const key = randomUUID();
  expect(await createSsecurepayOrder(config, key, line)).toEqual({ status: "pending", paymentUrl: config.payment + "/payment/test" });
  await createSsecurepayOrder(config, key, line);
  await expect(createSsecurepayOrder(config, key, { ...line, quantity: 1 })).rejects.toMatchObject({ status: 409 });
  expect(provider.calls()).toBe(1);
  provider.wrongAmount();
  await expect(reconcileSsecurepayOrder(config, key)).rejects.toMatchObject({ status: 409 });
  await expect(reconcileSsecurepayOrder(config, randomUUID())).rejects.toMatchObject({ status: 404 });
});

it("queries the original test order after an uncertain create and blocks unapproved redirects", async () => {
  const provider = fixture();
  provider.loseResponse();
  const key = randomUUID();
  await expect(createSsecurepayOrder(config, key, line)).rejects.toMatchObject({ status: 502 });
  await expect(createSsecurepayOrder(config, key, line)).rejects.toMatchObject({ status: 409 });
  expect(provider.calls()).toBe(1);
  expect(await reconcileSsecurepayOrder(config, key)).toEqual({ status: "paid", amount: expectedAmount });
  const other = fixture();
  other.wrongOrigin();
  await expect(createSsecurepayOrder(config, randomUUID(), line)).rejects.toMatchObject({ status: 409 });
});

it("verifies the full signed notification, checks amount, and accepts an exact retry", async () => {
  const provider = fixture();
  const key = randomUUID();
  await createSsecurepayOrder(config, key, line);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const headers = new Headers({ "App-ID": config.appId, Timestamp: timestamp, "X-Nonce": "fixture-nonce" });
  const body = { order_type: "single", order_no: "TEST1", merchant_order_no: provider.merchantOrder(),
    status: "paid", currency: "USD", amount: expectedAmount, converted_currency: "USD", converted_amount: expectedAmount,
    remaining_amount: "0.00", event_id: "EVT1", version: 1, children: [] };
  const sign = ssecurepaySignature(config, timestamp, "fixture-nonce", body);
  expect(() => receiveSsecurepayPayment(config, headers, { ...body, children: [{}], sign })).toThrow("invalid_notification");
  const wrong = { ...body, amount: "0.01" };
  expect(() => receiveSsecurepayPayment(config, headers, { ...wrong,
    sign: ssecurepaySignature(config, timestamp, "fixture-nonce", wrong) })).toThrow("notification_order_mismatch");
  const combined = { ...body, order_type: "combine" };
  expect(() => receiveSsecurepayPayment(config, headers, { ...combined,
    sign: ssecurepaySignature(config, timestamp, "fixture-nonce", combined) })).toThrow("invalid_notification");
  receiveSsecurepayPayment(config, headers, { ...body, sign });
  receiveSsecurepayPayment(config, headers, { ...body, sign });
  expect(await createSsecurepayOrder(config, key, line)).toEqual({ status: "paid" });
});

it("accepts V1 ordinary order creation, payment notification and reconciliation", async () => {
  const provider = fixture(1);
  const key = randomUUID();
  expect(await createSsecurepayOrder(config, key, line)).toMatchObject({ status: "pending" });

  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = { order_no: "TEST1", merchant_order_no: provider.merchantOrder(), status: "paid", currency: "USD",
    amount: expectedAmount, converted_currency: "USD", converted_amount: expectedAmount,
    payment_method: "fixture-method", occurred_at: "2026-12-01T12:00:00Z" };
  for (const nonce of ["v1-notification", "v1-retry"]) {
    const headers = new Headers({ "App-ID": config.appId, Timestamp: timestamp, "X-Nonce": nonce });
    receiveSsecurepayPayment(config, headers, { ...body, sign: ssecurepaySignature(config, timestamp, nonce, body) });
  }
  expect(await reconcileSsecurepayOrder(config, key)).toEqual({ status: "paid", amount: expectedAmount });
});
