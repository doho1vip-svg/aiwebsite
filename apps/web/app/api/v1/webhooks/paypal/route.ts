import { CheckoutProblem, sandboxConfig, sandboxError, sandboxJson, sandboxWebhook } from "@/lib/paypal-sandbox";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const config = sandboxConfig();
    if (!config) throw new CheckoutProblem(404, "paypal_sandbox_disabled");
    await sandboxWebhook(config, request, await sandboxJson(request));
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return sandboxError(error); }
}
