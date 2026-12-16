import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CheckoutExperience } from "@/components/checkout-experience";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Mock checkout",
  description: "Development-only mock checkout. No payment, order, reservation or shipment is created.",
  path: "/checkout",
});

export default function CheckoutPage() {
  return (
    <div className="container checkout-page">
      <Breadcrumbs items={[{ name: "Mock checkout" }]} />
      <header className="page-hero" style={{ paddingBottom: 24 }}>
        <span className="eyebrow">Development demonstration</span>
        <h1>Checkout without real money.</h1>
        <p>This flow validates the form, recalculates demo prices on the server and demonstrates idempotent mock responses. It is not a real order service.</p>
      </header>
      <CheckoutExperience />
    </div>
  );
}
