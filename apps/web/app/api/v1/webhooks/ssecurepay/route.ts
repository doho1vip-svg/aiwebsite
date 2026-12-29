import { receiveSsecurepayPayment, SsecurepayProblem, ssecurepayTestConfig } from "@/lib/ssecurepay-test";
import { CheckoutProblem, sandboxJson } from "@/lib/paypal-sandbox";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const config = ssecurepayTestConfig(request.headers.get("host"));
  if (!config) return new Response(null, { status: 404 });
  try {
    receiveSsecurepayPayment(config, request.headers, await sandboxJson(request));
    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(null, {
      status: error instanceof SsecurepayProblem || error instanceof CheckoutProblem ? error.status : 503,
    });
  }
}
