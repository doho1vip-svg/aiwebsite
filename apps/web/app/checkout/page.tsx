import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CheckoutExperience } from "@/components/checkout-experience";
import { PayPalSandboxCheckout } from "@/components/paypal-sandbox-checkout";
import { formatPrice, getProductBySku } from "@/lib/catalog";
import { MAX_QUANTITY } from "@/lib/cart";
import { pageMetadata } from "@/lib/site";
import { isPublicSandboxPilot, sandboxConfig, sandboxPilot } from "@/lib/paypal-sandbox";
import { ssecurepayTestConfig } from "@/lib/ssecurepay-test";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Mock checkout",
  description: "Development-only mock checkout. No payment, order, reservation or shipment is created.",
  path: "/checkout",
});

export default async function CheckoutPage({ searchParams }: {
  searchParams: Promise<{ "paypal-test"?: string | string[]; "buy-now"?: string | string[]; quantity?: string | string[] }>;
}) {
  const paypal = sandboxConfig();
  const query = await searchParams;
  const pilot = query["paypal-test"];
  if (pilot !== undefined) {
    const publicPage = isPublicSandboxPilot((await headers()).get("host") ?? "");
    const item = getProductBySku(sandboxPilot.sku);
    if ((!publicPage && (!paypal || paypal.publicPilot)) || pilot !== sandboxPilot.slug || !item) notFound();

    return (
      <div className="container checkout-page">
        <Breadcrumbs items={[{ name: item.product.name, path: `/products/${sandboxPilot.slug}` }, { name: "PayPal Sandbox" }]} />
        <header className="page-hero" style={{ paddingBottom: 24 }}>
          <h1>{item.product.name}</h1>
          <p>1 item · {formatPrice(item.product.price)} USD test subtotal</p>
        </header>
        {paypal ? (
          <PayPalSandboxCheckout clientId={paypal.clientId} lines={[{ sku: sandboxPilot.sku, quantity: 1 }]} />
        ) : (
          <p role="status" className="fact-note">PayPal Sandbox is waiting for merchant setup. Test payment is unavailable.</p>
        )}
        <Link href={`/products/${sandboxPilot.slug}`} className="text-link">Back to product</Link>
      </div>
    );
  }
  const sku = query["buy-now"];
  const quantity = Number(query.quantity);
  if (sku !== undefined && (typeof sku !== "string" || !getProductBySku(sku) ||
    typeof query.quantity !== "string" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY)) {
    notFound();
  }
  const directLine = typeof sku === "string" ? { sku, quantity } : undefined;
  const ssecurepayEnabled = Boolean(ssecurepayTestConfig((await headers()).get("host")));
  return (
    <div className="container checkout-page">
      <Breadcrumbs items={[{ name: "Mock checkout" }]} />
      <header className="page-hero" style={{ paddingBottom: 24 }}>
        <span className="eyebrow">Development demonstration</span>
        <h1>Checkout without real money.</h1>
        <p>This flow validates the form, recalculates demo prices on the server and demonstrates idempotent mock responses. It is not a real order service.</p>
      </header>
      <CheckoutExperience key={directLine ? `${directLine.sku}:${directLine.quantity}` : "cart"}
        directLine={directLine} ssecurepayEnabled={ssecurepayEnabled}
        paypalClientId={paypal?.publicPilot ? undefined : paypal?.clientId} />
    </div>
  );
}
