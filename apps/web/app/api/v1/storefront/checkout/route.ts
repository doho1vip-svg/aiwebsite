import { NextRequest, NextResponse } from "next/server";
import { checkoutSchema, type DobaSimulation, type MockCheckoutResult } from "@/lib/checkout";
import { cartSubtotal, resolveCartLines } from "@/lib/cart";
import { dataset } from "@/lib/catalog";
import { hashCheckoutInput, mockOrderStore } from "@/lib/mock-checkout-store";

export const runtime = "nodejs";

function problem(status: number, code: string, detail: string, requestId: string, errors?: unknown[]) {
  return NextResponse.json(
    {
      type: `https://demo.local/errors/${code}`,
      title: code.replaceAll("_", " "),
      status,
      code,
      detail,
      request_id: requestId,
      ...(errors ? { errors } : {}),
    },
    { status, headers: { "X-Request-Id": requestId } },
  );
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  if (dataset.kind !== "synthetic_demo" || process.env.ALLOW_MOCK_CHECKOUT === "false") {
    return problem(404, "mock_checkout_disabled", "Mock checkout is not enabled for this catalog.", requestId);
  }

  const idempotencyKey = request.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return problem(400, "idempotency_key_required", "Provide an Idempotency-Key between 8 and 128 characters.", requestId);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return problem(400, "invalid_json", "Request body must be valid JSON.", requestId);
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return problem(
      422,
      "validation_error",
      "One or more checkout fields are invalid.",
      requestId,
      parsed.error.issues.map((issue) => ({ field: issue.path.join("."), code: issue.code, message: issue.message })),
    );
  }

  const requestHash = hashCheckoutInput(parsed.data);
  const previous = mockOrderStore.get(idempotencyKey);
  if (previous) {
    if (previous.requestHash !== requestHash) {
      return problem(409, "idempotency_key_reused", "This Idempotency-Key was used with a different request payload.", requestId);
    }
    return NextResponse.json(previous.response, {
      status: 200,
      headers: { "Idempotent-Replayed": "true", "X-Request-Id": requestId },
    });
  }

  let resolved;
  try {
    resolved = resolveCartLines(parsed.data.lines);
  } catch (error) {
    return problem(422, "invalid_sku", error instanceof Error ? error.message : "One or more SKUs are invalid.", requestId);
  }

  const subtotal = cartSubtotal(resolved);
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replaceAll("-", "");
  const orderNumber = `DEMO-${datePart}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const dobaItems: DobaSimulation["items"] = resolved.flatMap(({ product, quantity }) =>
    product.dobaPreview
      ? [{ item_number: product.dobaPreview.itemNumber, quantity, ship_from: "US" }]
      : [],
  );
  const response: { data: MockCheckoutResult; meta: { request_id: string; notice: string } } = {
    data: {
      order_number: orderNumber,
      mode: "mock",
      amounts: {
        subtotal,
        shipping: null,
        tax: null,
        total: null,
        currency: dataset.currency,
      },
      payment_status: "not_charged",
      fulfillment_status: "not_submitted",
      persistence: "memory_only",
      ...(dobaItems.length > 0 ? {
        doba_simulation: {
          mode: "mock",
          items: dobaItems,
          stages: ["Order created", "Supplier handoff simulated", "Shipment simulated", "Delivery simulated"],
        },
      } : {}),
    },
    meta: { request_id: requestId, notice: dataset.notice },
  };

  // Store only a non-PII response and a request hash. No email/address is retained.
  mockOrderStore.set(idempotencyKey, { requestHash, response });

  return NextResponse.json(response, {
    status: 201,
    headers: { "X-Request-Id": requestId },
  });
}
