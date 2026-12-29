import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { cartSubtotal, resolveCartLines } from "./cart";
import { isDemoData } from "./catalog";
import { checkoutSchema } from "./checkout";

const sandboxHost = "sandbox.pennywoot.com";
const sandboxShopOrigin = `https://${sandboxHost}`;
const sandboxRenderHost = "pennywoot-sandbox.onrender.com";
const sandboxApiOrigin = "https://sandbox-api.ssecurepay.com";

const originSchema = z.url({ protocol: /^https$/ }).refine((value) => {
  const url = new URL(value);
  return url.origin === value;
});
const configSchema = z.object({
  api: z.literal(sandboxApiOrigin), shop: z.literal(sandboxShopOrigin), payment: originSchema, appId: z.string().min(1),
  apiKey: z.string().min(1), group: z.string().min(1).max(50), platform: z.string().min(1).max(50),
});
type Config = z.infer<typeof configSchema> & { file: string };
type Order = { id: string; owner: string; snapshot: string; amount: string; remote_id: string | null;
  payment_url: string | null; status: string; created_at: string };

export function ssecurepayTestConfig(host: string | null, env: Record<string, string | undefined> = process.env): Config | undefined {
  if (env.SSECUREPAY_TEST_ENABLED !== "true" || !isDemoData() || host !== sandboxHost ||
    env.RENDER !== "true" || env.RENDER_EXTERNAL_HOSTNAME !== sandboxRenderHost) return;
  const parsed = configSchema.safeParse({
    api: env.SSECUREPAY_TEST_API_ORIGIN, shop: env.SSECUREPAY_TEST_SHOP_ORIGIN, payment: env.SSECUREPAY_TEST_PAYMENT_ORIGIN,
    appId: env.SSECUREPAY_TEST_APP_ID, apiKey: env.SSECUREPAY_TEST_API_KEY,
    group: env.SSECUREPAY_TEST_GROUP_KEY, platform: env.SSECUREPAY_TEST_PLATFORM,
  });
  if (!parsed.success) return;
  return { ...parsed.data, file: env.SSECUREPAY_TEST_DB ?? resolve(process.cwd(), "../../storage/ssecurepay-test.sqlite3") };
}

export class SsecurepayProblem extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

const keySchema = z.string().uuid();
const lineSchema = checkoutSchema.shape.lines.element.strict();
const ref = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const money = z.string().regex(/^\d+\.\d{2}$/);
// V1 supports ordinary orders only and omits order_type. V2 specifies the type.
const ordinaryOrderType = z.literal("single").optional();
const signedEvent = z.object({
  order_type: ordinaryOrderType, order_no: ref, merchant_order_no: ref, status: z.literal("paid"),
  currency: z.literal("USD"), amount: money, converted_currency: z.literal("USD"), converted_amount: money,
  event_id: ref.optional(), paid_amount: money.optional(), remaining_amount: money.optional(),
  paid_order_no: ref.optional(), sign: z.string().regex(/^[a-f0-9]{64}$/),
});

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value !== null && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return "{" + Object.keys(object).sort().map((key) => canonical(key) + ":" + canonical(object[key])).join(",") + "}";
  }
  return JSON.stringify(value).replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
}

export function ssecurepaySignature(config: Pick<Config, "appId" | "apiKey">, timestamp: string, nonce: string, body: object) {
  return createHmac("sha256", config.apiKey).update([config.appId, timestamp, nonce, canonical(body)].join("\n")).digest("hex");
}

async function provider(config: Config, operation: "create" | "query", body: object) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomBytes(16).toString("hex");
  try {
    const response = await fetch(`${config.api}/api/order/${operation}`, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", "App-ID": config.appId, Timestamp: timestamp, "X-Nonce": nonce },
      body: canonical({ ...body, sign: ssecurepaySignature(config, timestamp, nonce, body) }),
    });
    const envelope = z.object({ code: z.number().int(), data: z.unknown() }).parse(await response.json());
    if (!response.ok || envelope.code !== 0) throw new Error("Provider rejected request");
    return envelope.data;
  } catch {
    throw new SsecurepayProblem(502, "provider_result_unconfirmed");
  }
}

function ledger(config: Config) {
  mkdirSync(dirname(config.file), { recursive: true });
  const db = new DatabaseSync(config.file);
  try {
    db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, snapshot TEXT NOT NULL, amount TEXT NOT NULL,
        remote_id TEXT UNIQUE, payment_url TEXT, status TEXT NOT NULL DEFAULT 'unconfirmed', created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, received_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS nonces (nonce TEXT PRIMARY KEY, received_at INTEGER NOT NULL);`);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function ownerKey(key: string) {
  if (!keySchema.safeParse(key).success) throw new SsecurepayProblem(400, "invalid_request_key");
  return createHash("sha256").update(key).digest("hex");
}

function readOrder(db: DatabaseSync, owner: string) {
  const order = db.prepare("SELECT * FROM orders WHERE owner=?").get(owner) as Order | undefined;
  if (!order) throw new SsecurepayProblem(404, "test_order_not_found");
  return order;
}

export async function createSsecurepayOrder(config: Config, key: string, input: unknown) {
  const line = lineSchema.safeParse(input);
  if (!line.success || line.data.sku.length > 64) throw new SsecurepayProblem(422, "invalid_test_item");
  let lines;
  try { lines = resolveCartLines([line.data]); } catch { throw new SsecurepayProblem(422, "invalid_test_item"); }
  const [{ product, sku, quantity }] = lines;
  const amount = cartSubtotal(lines);
  if (Number(amount) <= 0) throw new SsecurepayProblem(422, "invalid_test_amount");
  const items = [{ product_sku: sku, product_id: sku, product_url: `${config.shop}/products/${encodeURIComponent(product.slug)}`,
    product_name: product.name.slice(0, 255), unit_price: product.price, quantity }];
  const snapshot = canonical(items);
  const owner = ownerKey(key);
  const db = ledger(config);
  try {
    const now = Date.now();
    const inserted = db.prepare(`INSERT INTO orders(id,owner,snapshot,amount,created_at)
      SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM orders WHERE created_at>?) < 10
      ON CONFLICT(owner) DO NOTHING`).run("PW-TEST-" + randomUUID(), owner, snapshot, amount,
      new Date(now).toISOString(), new Date(now - 60_000).toISOString()).changes;
    if (!inserted && !db.prepare("SELECT 1 FROM orders WHERE owner=?").get(owner)) {
      throw new SsecurepayProblem(429, "test_checkout_rate_limited");
    }
    const order = readOrder(db, owner);
    if (order.snapshot !== snapshot || order.amount !== amount) throw new SsecurepayProblem(409, "test_order_changed");
    if (order.status === "paid") return { status: order.status };
    if (order.payment_url) return { status: order.status, paymentUrl: order.payment_url };
    if (!inserted) throw new SsecurepayProblem(409, "test_order_requires_reconciliation");
    const raw = await provider(config, "create", {
      merchant_order_no: order.id, group_key: config.group, platform: config.platform, currency: "USD",
      subtotal: amount, shipping_fee: "0.00", discount: "0.00", tax: "0.00", amount, items,
      customer: { first_name: "Test", last_name: "Buyer", email: "pennywoot-test@example.com" },
      shipping_address: { line1: "123 Example Street", city: "Los Angeles", state: "CA", country: "US", zip: "90001" },
      notify_url: `${config.shop}/api/v1/webhooks/ssecurepay`, return_url: `${config.shop}/checkout/ssecurepay-test`,
      cancel_url: `${config.shop}/checkout/ssecurepay-test?cancelled=1`, send_mail: "N",
    });
    const parsed = z.object({ order_no: ref, order_type: ordinaryOrderType, status: z.literal("pending"),
      payment_url: z.url({ protocol: /^https$/ }), converted_currency: z.literal("USD"), converted_amount: money }).safeParse(raw);
    if (!parsed.success) throw new SsecurepayProblem(409, "test_order_requires_reconciliation");
    const payment = new URL(parsed.data.payment_url);
    if (payment.origin !== config.payment || payment.username || payment.password || parsed.data.converted_amount !== amount) {
      throw new SsecurepayProblem(409, "test_order_requires_reconciliation");
    }
    db.prepare("UPDATE orders SET remote_id=?,payment_url=?,status='pending' WHERE id=? AND remote_id IS NULL")
      .run(parsed.data.order_no, payment.href, order.id);
    const saved = readOrder(db, owner);
    if (saved.remote_id !== parsed.data.order_no) throw new SsecurepayProblem(409, "test_order_requires_reconciliation");
    return { status: saved.status, paymentUrl: saved.status === "pending" ? saved.payment_url : undefined };
  } finally { db.close(); }
}

export async function reconcileSsecurepayOrder(config: Config, key: string) {
  const db = ledger(config);
  try {
    const order = readOrder(db, ownerKey(key));
    const raw = await provider(config, "query", { merchant_order_no: order.id, ...(order.remote_id ? { order_no: order.remote_id } : {}) });
    const parsed = z.object({ order_no: ref, merchant_order_no: ref, order_type: ordinaryOrderType,
      currency: z.literal("USD"), amount: money, converted_currency: z.literal("USD"), converted_amount: money,
      payment_status: z.string().nullable(), order_status: z.string(), paid_at: z.iso.datetime({ offset: true }).nullable() }).safeParse(raw);
    if (!parsed.success || parsed.data.merchant_order_no !== order.id || (order.remote_id && parsed.data.order_no !== order.remote_id) ||
      parsed.data.amount !== order.amount || parsed.data.converted_amount !== order.amount) {
      throw new SsecurepayProblem(409, "test_order_requires_reconciliation");
    }
    const remote = parsed.data;
    const paid = remote.payment_status === "paid" && remote.paid_at && ["paid", "pending_settlement", "shipped", "completed"].includes(remote.order_status);
    if (paid) db.prepare("UPDATE orders SET status='paid',remote_id=? WHERE id=? AND status IN ('pending','unconfirmed')")
      .run(remote.order_no, order.id);
    return { status: ["pending", "paid", "pending_settlement", "shipped", "completed"].includes(remote.order_status)
      ? readOrder(db, order.owner).status : "review", amount: order.amount };
  } finally { db.close(); }
}

export function receiveSsecurepayPayment(config: Config, headers: Headers, body: unknown) {
  const event = signedEvent.safeParse(body);
  const timestamp = headers.get("timestamp") ?? "";
  const nonce = headers.get("x-nonce") ?? "";
  const now = Math.floor(Date.now() / 1000);
  if (!event.success || headers.get("app-id") !== config.appId || !/^\d{10}$/.test(timestamp) ||
      Math.abs(now - Number(timestamp)) > 300 || !/^[\x21-\x7e]{1,128}$/.test(nonce)) {
    throw new SsecurepayProblem(401, "invalid_notification");
  }
  const { sign, ...unsigned } = body as z.infer<typeof signedEvent>;
  const expected = ssecurepaySignature(config, timestamp, nonce, unsigned);
  if (!timingSafeEqual(Buffer.from(sign, "hex"), Buffer.from(expected, "hex"))) {
    throw new SsecurepayProblem(401, "invalid_notification");
  }
  const data = event.data;
  const db = ledger(config);
  try {
    db.exec("BEGIN IMMEDIATE");
    const id = data.event_id ?? "single:" + data.order_no;
    if (!db.prepare("SELECT 1 FROM events WHERE id=?").get(id)) {
      const order = db.prepare("SELECT * FROM orders WHERE id=?").get(data.merchant_order_no) as Order | undefined;
      if (!order || (order.remote_id && order.remote_id !== data.order_no) || order.amount !== data.amount ||
        order.amount !== data.converted_amount || (data.paid_amount && data.paid_amount !== order.amount) ||
        (data.paid_order_no && data.paid_order_no !== data.order_no) || (data.remaining_amount && data.remaining_amount !== "0.00")) {
        throw new SsecurepayProblem(409, "notification_order_mismatch");
      }
      db.prepare("DELETE FROM nonces WHERE received_at<?").run(now - 600);
      if (!db.prepare("INSERT INTO nonces VALUES(?,?) ON CONFLICT DO NOTHING").run(nonce, now).changes) {
        throw new SsecurepayProblem(409, "notification_replay");
      }
      db.prepare("UPDATE orders SET status='paid',remote_id=? WHERE id=?").run(data.order_no, order.id);
      db.prepare("INSERT INTO events VALUES(?,?,?)").run(id, order.id, now);
    }
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  } finally { db.close(); }
}
