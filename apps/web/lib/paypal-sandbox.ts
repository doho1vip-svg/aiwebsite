import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { cartSubtotal, resolveCartLines } from "./cart";
import { checkoutSchema } from "./checkout";
import { isDemoData } from "./catalog";

export const sandboxPilot = {
  slug: "doba-d01027r32w6",
  sku: "DEMO-DOBA-D01027R32W6",
  checkoutPath: "/checkout?paypal-test=doba-d01027r32w6",
} as const;

export function isPublicSandboxPilot(host: string, env: Record<string, string | undefined> = process.env) {
  return env.RENDER === "true" && host === "pennywoot.com";
}

export class CheckoutProblem extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

const base = "https://api-m.sandbox.paypal.com";
const orderIdSchema = z.string().regex(/^[A-Z0-9]{1,36}$/);
const eventIdSchema = z.string().regex(/^[A-Z0-9-]{1,128}$/);
const cartSchema = checkoutSchema.pick({ lines: true }).strict();
const keySchema = z.string().uuid();
const amountSchema = z.object({ currency_code: z.literal("USD"), value: z.string().regex(/^\d+\.\d{2}$/) });
const orderSchema = z.object({
  id: orderIdSchema, intent: z.literal("CAPTURE"), status: z.string(),
  purchase_units: z.array(z.object({
    reference_id: z.string(), amount: amountSchema, payee: z.object({ merchant_id: z.string() }),
    payments: z.object({ captures: z.array(z.object({
      id: orderIdSchema, status: z.string(), amount: amountSchema,
    })).optional() }).optional(),
  })).length(1),
});

type Config = { clientId: string; secret: string; merchantId: string; webhookId?: string; file: string; publicPilot?: boolean };
type Order = {
  id: string; owner: string; snapshot: string; total: string; created_at: string; status: string;
  capture_request: string; capture_started_at: string | null; paypal_id: string | null; capture_id: string | null;
};

export function sandboxConfig(env: Record<string, string | undefined> = process.env): Config | undefined {
  const publicPilot = env.RENDER === "true";
  if (env.PAYPAL_SANDBOX_ENABLED !== "true" ||
      (publicPilot ? env.PAYPAL_SANDBOX_PUBLIC_PILOT !== "true" : !isDemoData())) return;
  const clientId = env.PAYPAL_SANDBOX_CLIENT_ID?.trim();
  const secret = env.PAYPAL_SANDBOX_CLIENT_SECRET?.trim();
  const merchantId = env.PAYPAL_SANDBOX_MERCHANT_ID?.trim();
  if (!clientId || !secret || !merchantId) return;
  return { clientId, secret, merchantId, webhookId: env.PAYPAL_SANDBOX_WEBHOOK_ID?.trim(), publicPilot,
    file: env.PAYPAL_SANDBOX_DB || (publicPilot ? "/tmp/pennywoot-paypal-sandbox.sqlite3" :
      resolve(process.cwd(), "../../storage/paypal-sandbox.sqlite3")) };
}

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function openStore(config: Config) {
  mkdirSync(dirname(config.file), { recursive: true });
  const db = new DatabaseSync(config.file);
  try {
    db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS paypal_orders(
        id TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE, snapshot TEXT NOT NULL, total TEXT NOT NULL,
        created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'created', capture_request TEXT NOT NULL UNIQUE,
        capture_started_at TEXT, paypal_id TEXT UNIQUE, capture_id TEXT UNIQUE
      );
      CREATE TABLE IF NOT EXISTS paypal_events(
        id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES paypal_orders(id),
        kind TEXT NOT NULL, received_at TEXT NOT NULL
      );`);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

async function paypal(config: Config, path: string, method = "GET", body?: object, requestId?: string) {
  try {
    const tokenResult = await fetch(base + "/v1/oauth2/token", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Basic " + Buffer.from(config.clientId + ":" + config.secret).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!tokenResult.ok) throw new CheckoutProblem(502, "paypal_authentication_failed");
    const token = z.object({ access_token: z.string().min(1) }).parse(await tokenResult.json());
    const response = await fetch(base + path, {
      method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + token.access_token, "Content-Type": "application/json", Prefer: "return=representation",
        ...(requestId ? { "PayPal-Request-Id": requestId } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new CheckoutProblem(response.status >= 500 ? 503 : 409, "paypal_request_unconfirmed");
    return await response.json();
  } catch (error) {
    if (error instanceof CheckoutProblem) throw error;
    throw new CheckoutProblem(503, "paypal_request_unconfirmed");
  }
}

function findOrder(db: DatabaseSync, owner: string, id?: string): Order {
  const row = db.prepare("SELECT * FROM paypal_orders WHERE owner=?").get(owner) as Order | undefined;
  if (!row || (id && row.paypal_id !== id)) throw new CheckoutProblem(404, "sandbox_order_not_found");
  return row;
}

function validateOrder(config: Config, row: Order, raw: unknown) {
  const parsed = orderSchema.safeParse(raw);
  if (!parsed.success) throw new CheckoutProblem(502, "paypal_response_unconfirmed");
  const remote = parsed.data;
  const [unit] = remote.purchase_units;
  if ((row.paypal_id && remote.id !== row.paypal_id) || unit.reference_id !== row.id ||
    unit.payee.merchant_id !== config.merchantId || unit.amount.value !== row.total) {
    throw new CheckoutProblem(409, "paypal_order_mismatch");
  }
  return remote;
}

export async function createSandboxOrder(config: Config, key: string, input: unknown) {
  const cart = cartSchema.safeParse(input);
  if (!cart.success) throw new CheckoutProblem(422, "invalid_sandbox_cart");
  if (config.publicPilot && (cart.data.lines.length !== 1 ||
      cart.data.lines[0].sku !== sandboxPilot.sku || cart.data.lines[0].quantity !== 1)) {
    throw new CheckoutProblem(422, "invalid_sandbox_pilot_cart");
  }
  let lines;
  try { lines = resolveCartLines(cart.data.lines); } catch { throw new CheckoutProblem(422, "invalid_sandbox_sku"); }
  const snapshot = JSON.stringify(lines.map(({ product, sku, quantity }) => ({
    sku, title: product.name, unitPrice: product.price, quantity,
  })).sort((a, b) => a.sku.localeCompare(b.sku)));
  const owner = digest(keySchema.parse(key));
  const total = cartSubtotal(lines);
  const db = openStore(config);
  try {
    if (config.publicPilot) {
      const recent = db.prepare("SELECT COUNT(*) AS count FROM paypal_orders WHERE created_at > ?")
        .get(new Date(Date.now() - 60_000).toISOString());
      if (Number(recent?.count) >= 10 && !db.prepare("SELECT 1 FROM paypal_orders WHERE owner = ?").get(owner)) {
        throw new CheckoutProblem(429, "sandbox_checkout_rate_limited");
      }
    }
    db.prepare(`INSERT INTO paypal_orders (id,owner,snapshot,total,created_at,capture_request)
      VALUES(?,?,?,?,?,?) ON CONFLICT(owner) DO NOTHING`).run(randomUUID(), owner, snapshot, total, new Date().toISOString(), randomUUID());
    const row = findOrder(db, owner);
    if (row.snapshot !== snapshot || row.total !== total) throw new CheckoutProblem(409, "sandbox_cart_changed");
    if (row.paypal_id) return { id: row.paypal_id, status: row.status };
    if (Date.now() - Date.parse(row.created_at) > 15 * 60_000) throw new CheckoutProblem(409, "sandbox_create_window_expired");
    const remote = validateOrder(config, row, await paypal(config, "/v2/checkout/orders", "POST", {
      intent: "CAPTURE",
      purchase_units: [{ reference_id: row.id, amount: { currency_code: "USD", value: row.total },
        payee: { merchant_id: config.merchantId } }],
      payment_source: { paypal: { experience_context: { shipping_preference: "NO_SHIPPING" } } },
    }, row.id));
    db.prepare("UPDATE paypal_orders SET paypal_id=? WHERE id=? AND paypal_id IS NULL").run(remote.id, row.id);
    const saved = findOrder(db, owner, remote.id);
    return { id: remote.id, status: saved.status };
  } finally { db.close(); }
}

function recordCapture(db: DatabaseSync, row: Order, remote: ReturnType<typeof validateOrder>) {
  const captures = remote.purchase_units[0].payments?.captures ?? [];
  if (captures.length > 1 || (captures[0] && (captures[0].amount.value !== row.total ||
    (row.capture_id && captures[0].id !== row.capture_id)))) {
    throw new CheckoutProblem(409, "paypal_capture_mismatch");
  }
  const capture = captures[0];
  if (capture) {
    const statuses: Record<string, string> = { COMPLETED: "completed", PENDING: "pending", DECLINED: "declined",
      DENIED: "declined", FAILED: "declined", REFUNDED: "refunded", PARTIALLY_REFUNDED: "partially_refunded" };
    const status = statuses[capture.status] ?? "pending";
    db.prepare(`UPDATE paypal_orders SET capture_id=?,status=? WHERE id=?
      AND (status='created' OR status='pending'
      OR (status='completed' AND ? IN ('refunded','partially_refunded'))
      OR (status='partially_refunded' AND ?='refunded'))`).run(capture.id, status, row.id, status, status);
  }
  const current = findOrder(db, row.owner);
  return { id: remote.id, status: current.status, amount: row.total, currency: "USD", reference: row.id };
}

export async function sandboxOrderStatus(config: Config, key: string, id: string, capture: boolean) {
  const db = openStore(config);
  try {
    const row = findOrder(db, digest(keySchema.parse(key)), orderIdSchema.parse(id));
    const url = "/v2/checkout/orders/" + id;
    let remote = validateOrder(config, row, await paypal(config, url));
    if (capture && row.status === "created" && remote.status === "APPROVED" && !remote.purchase_units[0].payments?.captures?.length) {
      db.prepare("UPDATE paypal_orders SET capture_started_at=COALESCE(capture_started_at,?) WHERE id=?")
        .run(new Date().toISOString(), row.id);
      const started = findOrder(db, row.owner).capture_started_at;
      if (!started || Date.now() - Date.parse(started) > 15 * 60_000) {
        throw new CheckoutProblem(409, "sandbox_capture_requires_reconciliation");
      }
      remote = validateOrder(config, row, await paypal(config, url + "/capture", "POST", {}, row.capture_request));
    }
    return recordCapture(db, row, remote);
  } finally { db.close(); }
}

export async function sandboxWebhook(config: Config, request: Request, event: unknown) {
  if (!config.webhookId) throw new CheckoutProblem(503, "sandbox_webhook_not_configured");
  const schema = z.object({ id: eventIdSchema, event_type: z.string(), resource: z.object({
    id: eventIdSchema,
    supplementary_data: z.object({ related_ids: z.object({ order_id: orderIdSchema.optional(), capture_id: orderIdSchema.optional() }) }).optional(),
  }) });
  const parsed = schema.safeParse(event);
  if (!parsed.success) throw new CheckoutProblem(400, "invalid_paypal_event");
  const headers: Record<string, string> = {};
  for (const field of ["auth-algo", "cert-url", "transmission-id", "transmission-sig", "transmission-time"]) {
    const value = request.headers.get("paypal-" + field);
    if (!value || value.length > 2048) throw new CheckoutProblem(400, "missing_paypal_signature");
    headers[field.replaceAll("-", "_")] = value;
  }
  const verification = z.object({ verification_status: z.string() }).parse(await paypal(config,
    "/v1/notifications/verify-webhook-signature", "POST", { ...headers, webhook_id: config.webhookId, webhook_event: event }));
  if (verification.verification_status !== "SUCCESS") throw new CheckoutProblem(400, "invalid_paypal_signature");
  if (!["COMPLETED", "PENDING", "DENIED", "REFUNDED", "REVERSED"].some(state => parsed.data.event_type === "PAYMENT.CAPTURE." + state)) return;
  const { resource, id, event_type } = parsed.data;
  const db = openStore(config);
  try {
    if (db.prepare("SELECT id FROM paypal_events WHERE id=?").get(id)) return;
    const related = resource.supplementary_data?.related_ids;
    const row = db.prepare("SELECT * FROM paypal_orders WHERE paypal_id=? OR capture_id=?").get(
      related?.order_id ?? null, related?.capture_id ?? resource.id) as Order | undefined;
    if (!row?.paypal_id) return;
    const remote = validateOrder(config, row, await paypal(config, "/v2/checkout/orders/" + row.paypal_id));
    db.exec("BEGIN IMMEDIATE");
    try {
      recordCapture(db, row, remote);
      db.prepare("INSERT INTO paypal_events VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING")
        .run(id, row.id, event_type, new Date().toISOString());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  } finally { db.close(); }
}

export async function sandboxJson(request: Request) {
  const body = request.body?.getReader();
  if (!body || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    throw new CheckoutProblem(415, "json_required");
  }
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const chunk = await body.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > 128 * 1024) {
      await body.cancel();
      throw new CheckoutProblem(413, "paypal_body_too_large");
    }
    text += decoder.decode(chunk.value, { stream: true });
  }
  try { return JSON.parse(text + decoder.decode()); } catch { throw new CheckoutProblem(400, "invalid_json"); }
}

export function sandboxResponse(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function sandboxError(error: unknown) {
  if (error instanceof CheckoutProblem) return sandboxResponse({ code: error.code }, error.status);
  if (error instanceof z.ZodError) return sandboxResponse({ code: "invalid_sandbox_request" }, 422);
  return sandboxResponse({ code: "sandbox_temporarily_unavailable" }, 503);
}
