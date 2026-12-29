"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { formatPrice, getProductBySku } from "@/lib/catalog";
import { checkoutSchema, type MockCheckoutResult } from "@/lib/checkout";
import { calculateLineTotal, type CartLineInput } from "@/lib/cart";
import { useCart } from "@/components/cart-provider";
import { CheckIcon } from "@/components/icons";
import { PayPalSandboxCheckout } from "@/components/paypal-sandbox-checkout";
import { SsecurepayTestButton } from "@/components/ssecurepay-test-checkout";

const initialForm = {
  email: "",
  firstName: "",
  lastName: "",
  address1: "",
  address2: "",
  city: "",
  state: "",
  postalCode: "",
};

export function CheckoutExperience({ paypalClientId, directLine, ssecurepayEnabled }: {
  paypalClientId?: string; directLine?: CartLineInput; ssecurepayEnabled?: boolean;
}) {
  const { lines: cartLines, hydrated, clearCart } = useCart();
  const lines = directLine ? [directLine] : cartLines;
  const [form, setForm] = useState(initialForm);
  const [acknowledged, setAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MockCheckoutResult | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const update = (field: keyof typeof initialForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  if (result) {
    return (
      <div className="mock-success" role="status">
        <div className="mock-success-icon"><CheckIcon size={28} /></div>
        <span className="eyebrow">Mock checkout complete</span>
        <h1>Demo order created.</h1>
        <p><strong>No payment was taken, no stock was reserved and no supplier was contacted.</strong></p>
        <p>Your demonstration order reference is:</p>
        <span className="order-number">{result.order_number}</span>
        <p style={{ marginTop: 18 }}>Demo merchandise subtotal: <strong>{formatPrice(result.amounts.subtotal)} {result.amounts.currency}</strong>. Shipping, tax and final total are not calculated.</p>
        {result.doba_simulation && (
          <section className="notice-box" style={{ marginTop: 18, textAlign: "left" }} aria-labelledby="doba-simulation">
            <h2 id="doba-simulation">Doba fulfillment simulation</h2>
            <p>US ship-from items: {result.doba_simulation.items.map((item) => `${item.item_number} × ${item.quantity}`).join(", ")}</p>
            <ol>
              {result.doba_simulation.stages.map((stage) => <li key={stage}>{stage}</li>)}
            </ol>
          </section>
        )}
        <p style={{ marginTop: 18 }}>This record is stored only in temporary server memory and will disappear when the development server restarts.</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 26 }}>
          <Link href="/search" className="button button-primary">Continue browsing</Link>
          <Link href="/guides" className="button button-secondary">Read buying guides</Link>
        </div>
      </div>
    );
  }

  if (!directLine && !hydrated) {
    return <p className="fact-note">Loading demo cart…</p>;
  }

  if (hydrated && lines.length === 0) {
    return (
      <div className="empty-state">
        <h2>Your demo cart is empty</h2>
        <p>Add a sample product before testing checkout.</p>
        <Link href="/search" className="button button-primary">Browse products</Link>
      </div>
    );
  }


  return (
    <div className="checkout-grid">
      <form
        className="checkout-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setError(null);
          const payload = {
            lines,
            ...form,
            country: "US" as const,
            paymentProvider: "mock" as const,
            demoAcknowledged: acknowledged,
            attribution: {
              referrer: document.referrer || undefined,
            },
          };
          const parsed = checkoutSchema.safeParse(payload);
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Checkout details are incomplete.");
            return;
          }

          idempotencyKey.current ??= crypto.randomUUID();
          setSubmitting(true);
          try {
            const response = await fetch("/api/v1/storefront/checkout", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Idempotency-Key": idempotencyKey.current,
              },
              body: JSON.stringify(parsed.data),
            });
            const body = await response.json() as { data?: MockCheckoutResult; detail?: string; errors?: { message: string }[] };
            if (!response.ok) {
              setError(body.errors?.[0]?.message ?? body.detail ?? "Mock checkout failed. Please try again.");
              return;
            }
            if (body.data) {
              setResult(body.data);
              if (!directLine) clearCart();
            }
          } catch {
            setError("The demo API is unavailable. Your cart is unchanged; please try again.");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <span className="eyebrow">Fictitious details only</span>
        <h2>Mock checkout</h2>
        <div className="notice-box" style={{ marginBottom: 22 }}>
          Do not enter your real name, address or payment information. No card fields are present. Use invented test details only.
        </div>
        {error ? <div className="form-error" role="alert">{error}</div> : null}

        <div className="form-grid">
          <div className="form-field full">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="off" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="test@example.com" required />
          </div>
          <div className="form-field">
            <label htmlFor="firstName">First name</label>
            <input id="firstName" autoComplete="off" value={form.firstName} onChange={(event) => update("firstName", event.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="lastName">Last name</label>
            <input id="lastName" autoComplete="off" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} required />
          </div>
          <div className="form-field full">
            <label htmlFor="address1">Address line 1</label>
            <input id="address1" autoComplete="off" value={form.address1} onChange={(event) => update("address1", event.target.value)} required />
          </div>
          <div className="form-field full">
            <label htmlFor="address2">Address line 2 (optional)</label>
            <input id="address2" autoComplete="off" value={form.address2} onChange={(event) => update("address2", event.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="city">City</label>
            <input id="city" autoComplete="off" value={form.city} onChange={(event) => update("city", event.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="state">State (2 letters)</label>
            <input id="state" maxLength={2} autoComplete="off" value={form.state} onChange={(event) => update("state", event.target.value)} placeholder="CA" required />
          </div>
          <div className="form-field">
            <label htmlFor="postalCode">ZIP code</label>
            <input id="postalCode" inputMode="numeric" autoComplete="off" value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} placeholder="90001" required />
          </div>
          <div className="form-field">
            <label htmlFor="country">Country</label>
            <select id="country" value="US" disabled><option value="US">United States (demo only)</option></select>
          </div>
        </div>

        <label className="form-checkbox">
          <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
          <span>I understand this is a mock checkout and no real order, payment, reservation or shipment will be created.</span>
        </label>

        <button type="submit" className="button button-primary button-full" disabled={submitting || !acknowledged}>
          {submitting ? "Processing mock checkout…" : "Complete mock checkout"}
        </button>
      </form>

      <aside className="checkout-summary">
        <h2>{directLine ? "Buy now summary" : "Demo order summary"}</h2>
        {lines.map((line) => (
          <CheckoutLine key={line.sku} sku={line.sku} quantity={line.quantity} />
        ))}
        <div className="checkout-total"><span>Merchandise subtotal</span><span>Calculated by API</span></div>
        <p style={{ color: "var(--muted)", fontSize: ".76rem", marginTop: 14 }}>
          Shipping, tax and final total are not calculated. No payment authorization or fraud check is performed.
        </p>
        {paypalClientId && <PayPalSandboxCheckout clientId={paypalClientId} lines={lines} />}
        {directLine && <SsecurepayTestButton key={`${directLine.sku}:${directLine.quantity}`} line={directLine} enabled={Boolean(ssecurepayEnabled)} />}
        <Link href="/search" className="text-link" style={{ marginTop: 18 }}>Continue browsing</Link>
      </aside>
    </div>
  );
}

function CheckoutLine({ sku, quantity }: { sku: string; quantity: number }) {
  const match = getProductBySku(sku);
  if (!match) return <div className="checkout-summary-line"><span>{sku}</span><strong>Unavailable demo SKU × {quantity}</strong></div>;
  return (
    <div className="checkout-summary-line">
      <span>{match.product.name} × {quantity}</span>
      <strong>{formatPrice(calculateLineTotal(match.product.price, quantity))}</strong>
    </div>
  );
}
