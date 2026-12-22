import {
  CheckoutProblem, createSandboxOrder, isPublicSandboxPilot, sandboxConfig, sandboxError, sandboxJson,
  sandboxOrderStatus, sandboxResponse,
} from "@/lib/paypal-sandbox";

export const runtime = "nodejs";
type Context = { params: Promise<{ operation?: string[] }> };

async function handle(request: Request, context: Context) {
  try {
    const config = sandboxConfig();
    const host = request.headers.get("host") ?? "";
    const allowedHost = config?.publicPilot ? isPublicSandboxPilot(host) : /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(host);
    if (!config || !allowedHost) {
      throw new CheckoutProblem(404, "paypal_sandbox_disabled");
    }
    if (request.method === "POST" && request.headers.get("origin") !== (config.publicPilot ? "https://" : "http://") + host) {
      throw new CheckoutProblem(403, "origin_rejected");
    }
    const key = request.headers.get("idempotency-key") ?? "";
    const { operation = [] } = await context.params;
    if (request.method === "POST" && operation.length === 0) {
      return sandboxResponse({ data: await createSandboxOrder(config, key, await sandboxJson(request)) }, 201);
    }
    if (request.method === "POST" && operation.length === 2 && operation[1] === "capture") {
      return sandboxResponse({ data: await sandboxOrderStatus(config, key, operation[0], true) });
    }
    if (request.method === "GET" && operation.length === 1) {
      return sandboxResponse({ data: await sandboxOrderStatus(config, key, operation[0], false) });
    }
    throw new CheckoutProblem(404, "unknown_sandbox_operation");
  } catch (error) { return sandboxError(error); }
}

export const GET = handle;
export const POST = handle;
