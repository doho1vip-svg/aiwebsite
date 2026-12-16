"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatPrice, getProductBySku } from "@/lib/catalog";
import { useCart } from "@/components/cart-provider";
import { calculateLineTotal, cartSubtotal, type ResolvedCartLine } from "@/lib/cart";
import { CloseIcon } from "@/components/icons";

export function CartDrawer() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { lines, isOpen, closeCart, updateQuantity, removeItem, count } = useCart();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const resolved = lines.flatMap((line): ResolvedCartLine[] => {
    const match = getProductBySku(line.sku);
    if (!match) return [];
    return [{ ...line, ...match, lineTotal: calculateLineTotal(match.product.price, line.quantity) }];
  });
  const subtotal = cartSubtotal(resolved);

  return (
    <dialog
      ref={dialogRef}
      className="cart-dialog"
      aria-labelledby="cart-title"
      onClose={closeCart}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeCart();
      }}
    >
      <div className="cart-panel">
        <div className="cart-header">
          <div>
            <span className="eyebrow">Demo cart</span>
            <h2 id="cart-title">Your selection <span>({count})</span></h2>
          </div>
          <button type="button" className="icon-button" onClick={closeCart} aria-label="Close cart"><CloseIcon /></button>
        </div>

        <div className="cart-notice">
          Samples only. Checkout is a mock; no payment will be taken and no order will be submitted.
        </div>

        {resolved.length === 0 ? (
          <div className="cart-empty">
            <p>Your demo cart is empty.</p>
            <Link href="/search" className="button button-primary" onClick={closeCart}>Explore sample products</Link>
          </div>
        ) : (
          <>
            <div className="cart-lines">
              {resolved.map((line) => (
                <article className="cart-line" key={line.sku}>
                  <div>
                    <h3><Link href={`/products/${line.product.slug}`} onClick={closeCart}>{line.product.name}</Link></h3>
                    <p>{line.variant.label} · <span className="sample-text">Demo SKU</span></p>
                    <button type="button" className="text-button" onClick={() => removeItem(line.sku)}>Remove</button>
                  </div>
                  <div className="cart-line-controls">
                    <label>
                      <span className="sr-only">Quantity for {line.product.name}</span>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={line.quantity}
                        onChange={(event) => updateQuantity(line.sku, Number(event.target.value))}
                      />
                    </label>
                    <strong>{formatPrice(line.lineTotal)}</strong>
                  </div>
                </article>
              ))}
            </div>
            <div className="cart-summary">
              <div><span>Merchandise subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
              <p>Shipping, tax and final total are not calculated in this demo.</p>
              <Link href="/checkout" className="button button-primary button-full" onClick={closeCart}>Continue to mock checkout</Link>
              <button type="button" className="text-button cart-continue" onClick={closeCart}>Continue browsing</button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
