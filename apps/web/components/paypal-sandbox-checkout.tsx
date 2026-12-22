"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type { CartLineInput } from "@/lib/cart";

type Checkout = { key: string; id?: string; cart: string };
type Order = { id: string; status: string; amount?: string; reference?: string };
type PayPal = {
  createInstance: (config: { clientId: string; components: string[] }) => Promise<{
    findEligibleMethods: () => Promise<{ isEligible: (method: string) => boolean }>;
    createPayPalOneTimePaymentSession: (handlers: {
      onApprove: (data: { orderId: string }) => Promise<void>;
      onCancel: () => void;
      onError: () => void;
    }) => Promise<{ start: (options: { presentationMode: "auto" }, order: Promise<{ orderId: string }>) => Promise<void> }>;
  }>;
};

const storageKey = "pennywoot.paypal-sandbox";
const endpoint = "/api/v1/storefront/paypal/orders";

async function orderRequest(path: string, key: string, method: "GET" | "POST", body?: object) {
  const response = await fetch(endpoint + path, {
    method, headers: { "Idempotency-Key": key, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json() as { data?: Order };
  if (!response.ok || !result.data) throw new Error("Sandbox payment has not been confirmed.");
  return result.data;
}

export function PayPalSandboxCheckout({ clientId, lines }: { clientId: string; lines: CartLineInput[] }) {
  const container = useRef<HTMLDivElement>(null);
  const active = useRef<Checkout | null>(null);
  const busy = useRef(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<Order>();
  const [saved, setSaved] = useState<Checkout | null>(null);
  const cart = JSON.stringify(lines);

  useEffect(() => {
    try { setSaved(JSON.parse(sessionStorage.getItem(storageKey) ?? "null")); } catch { /* No restorable checkout. */ }
  }, []);

  useEffect(() => {
    const target = container.current;
    const paypal = (window as Window & { paypal?: PayPal }).paypal;
    if (!ready || !paypal || !target) return;
    let disposed = false;
    const items = JSON.parse(cart) as CartLineInput[];
    const update = (checkout: Checkout) => {
      active.current = checkout;
      sessionStorage.setItem(storageKey, JSON.stringify(checkout));
      setSaved(checkout);
    };

    async function mount(sdk: PayPal, element: HTMLDivElement) {
      const instance = await sdk.createInstance({ clientId, components: ["paypal-payments"] });
      if (!(await instance.findEligibleMethods()).isEligible("paypal")) {
        if (!disposed) setNotice("PayPal Sandbox is unavailable in this browser.");
        return;
      }
      const session = await instance.createPayPalOneTimePaymentSession({
        onApprove: async ({ orderId }) => {
          const current = active.current;
          if (!current || current.id !== orderId) return;
          try {
            setResult(await orderRequest(`/${orderId}/capture`, current.key, "POST"));
            setNotice("");
          } catch { setNotice("Payment status is unconfirmed. Select Check payment status."); }
        },
        onCancel: () => setNotice("Sandbox checkout cancelled."),
        onError: () => setNotice("Sandbox payment status is unconfirmed. Check the payment status if an order was created."),
      });
      if (disposed) return;
      const button = document.createElement("paypal-button");
      button.addEventListener("click", () => {
        if (busy.current) return;
        if (!items.length) return setNotice("Add a sample product before testing.");
        busy.current = true;
        setNotice("");
        const order = (async () => {
          const previous = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as Checkout | null;
          if (previous && previous.cart !== cart) throw new Error("Check or clear the existing sandbox payment first.");
          const checkout = previous ?? { key: crypto.randomUUID(), cart };
          update(checkout);
          const created = await orderRequest("", checkout.key, "POST", { lines: items });
          update({ ...checkout, id: created.id });
          if (created.status !== "created") {
            throw new Error("This Sandbox order has already been processed. Check its payment status.");
          }
          return { orderId: created.id };
        })();
        void session.start({ presentationMode: "auto" }, order)
          .catch((error: unknown) => setNotice(error instanceof Error && [
            "Check or clear the existing sandbox payment first.",
            "This Sandbox order has already been processed. Check its payment status.",
          ].includes(error.message) ? error.message : "Sandbox checkout was not confirmed."))
          .finally(() => { busy.current = false; });
      });
      element.replaceChildren(button);
    }
    void mount(paypal, target).catch(() => { if (!disposed) setNotice("Unable to load PayPal Sandbox."); });
    return () => { disposed = true; target.replaceChildren(); };
  }, [cart, clientId, ready]);

  return <section className="notice-box" aria-label="PayPal Sandbox">
    <Script src="https://www.sandbox.paypal.com/web-sdk/v6/core" strategy="afterInteractive"
      onReady={() => setReady(true)} onError={() => setNotice("Unable to load PayPal Sandbox.")} />
    <h2>PayPal Sandbox</h2>
    <p>Use a PayPal Sandbox buyer account. This test creates no shipment.</p>
    <div ref={container} />
    {saved?.id && <button type="button" className="button button-secondary" onClick={() => {
      void orderRequest(`/${saved.id}`, saved.key, "GET").then((order) => {
        setResult(order);
        setNotice("");
      }, () => setNotice("Unable to confirm payment status. Check again later."));
    }}>Check payment status</button>}
    {result && <p role="status">{result.status === "completed" ? "Sandbox payment confirmed" : `Sandbox payment status: ${result.status}`}
      {result.amount && ` · $${result.amount} USD`}{result.reference && ` · Order ${result.reference}`}.</p>}
    {result && ["completed", "declined", "refunded"].includes(result.status) && <button type="button"
      className="button button-secondary" onClick={() => {
        sessionStorage.removeItem(storageKey);
        active.current = null;
        setSaved(null);
        setResult(undefined);
        setNotice("");
      }}>Start a new sandbox payment</button>}
    {notice && <p role="alert">{notice}</p>}
  </section>;
}
