import { createSsecurepayOrder, reconcileSsecurepayOrder, SsecurepayProblem, ssecurepayTestConfig } from "@/lib/ssecurepay-test";
import { CheckoutProblem, sandboxJson } from "@/lib/paypal-sandbox";

export const runtime = "nodejs";

async function handle(request: Request) {
  const config = ssecurepayTestConfig(request.headers.get("host"));
  if (!config) return Response.json({ code: "test_payment_unavailable" }, { status: 404 });
  const key = request.headers.get("idempotency-key") ?? "";
  try {
    if (request.method === "POST") {
      if (request.headers.get("origin") !== config.shop) {
        return Response.json({ code: "origin_rejected" }, { status: 403 });
      }
      return Response.json(await createSsecurepayOrder(config, key, await sandboxJson(request)), {
        headers: { "Cache-Control": "no-store" },
      });
    }
    return Response.json(await reconcileSsecurepayOrder(config, key), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SsecurepayProblem || error instanceof CheckoutProblem) {
      return Response.json({ code: error.code }, { status: error.status });
    }
    return Response.json({ code: "test_payment_unavailable" }, { status: 503 });
  }
}

export const POST = handle;
export const GET = handle;
