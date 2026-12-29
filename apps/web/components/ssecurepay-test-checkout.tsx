"use client";

import { useState } from "react";
import type { CartLineInput } from "@/lib/cart";

const endpoint = "/api/v1/storefront/ssecurepay/orders";
const keyName = "pennywoot.ssecurepay.test";

export function SsecurepayTestButton({ line, enabled }: { line: CartLineInput; enabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <section className="notice-box" aria-label="SsecurePay test payment" style={{ marginTop: 16 }}>
      <h2>SsecurePay test payment</h2>
      <button type="button" className="button button-secondary button-full" disabled={!enabled || busy}
        onClick={async () => {
          setBusy(true);
          setMessage("");
          try {
            const lineId = `${line.sku}:${line.quantity}`;
            const existing = sessionStorage.getItem(`${keyName}:${lineId}`);
            const key = existing ?? crypto.randomUUID();
            sessionStorage.setItem(`${keyName}:${lineId}`, key);
            sessionStorage.setItem(keyName, key);
            const response = await fetch(endpoint, { method: "POST", headers: {
              "Content-Type": "application/json", "Idempotency-Key": key,
            }, body: JSON.stringify(line) });
            const result = await response.json();
            if (response.ok && result.paymentUrl) {
              window.location.assign(result.paymentUrl);
              return;
            }
            setMessage("Check payment status before starting another test order.");
          } catch {
            setMessage("The test checkout is unavailable.");
          } finally { setBusy(false); }
        }}>
        {busy ? "Preparing test payment…" : "Continue to SsecurePay"}
      </button>
      <p role="status">{!enabled ? "Waiting for the merchant test configuration." : message}</p>
      {message && enabled && <a href="/checkout/ssecurepay-test" className="text-link">Check payment status</a>}
    </section>
  );
}

export function SsecurepayTestStatus({ cancelled }: { cancelled: boolean }) {
  const [message, setMessage] = useState(cancelled ? "You left the test checkout." : "Check the test payment status.");
  const [busy, setBusy] = useState(false);
  return (
    <div className="notice-box">
      <p role="status">{message}</p>
      <button type="button" className="button button-secondary" disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          const key = sessionStorage.getItem(keyName);
          if (!key) {
            setMessage("Open this page in the tab used to start the test payment.");
            return;
          }
          const response = await fetch(endpoint, { headers: { "Idempotency-Key": key }, cache: "no-store" });
          const result = await response.json();
          setMessage(response.ok && result.status === "paid"
            ? "Test payment confirmed."
            : response.ok && result.status === "pending"
              ? "The test payment is still pending."
              : "The test payment could not be confirmed. Check the merchant test dashboard.");
        } catch {
          setMessage("The status check is unavailable.");
        } finally { setBusy(false); }
      }}>{busy ? "Checking…" : "Check status"}</button>
    </div>
  );
}
