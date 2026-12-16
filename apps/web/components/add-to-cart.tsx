"use client";

import { useState } from "react";
import type { Product } from "@/lib/catalog";
import { useCart } from "@/components/cart-provider";
import { CheckIcon } from "@/components/icons";

export function AddToCart({ product }: { product: Product }) {
  const [sku, setSku] = useState(product.variants[0]?.sku ?? "");
  const [quantity, setQuantity] = useState(1);
  const { addItem } = useCart();

  if (!product.variants.length) return null;

  return (
    <div className="purchase-box">
      <fieldset className="variant-fieldset">
        <legend>Option</legend>
        <div className="variant-options">
          {product.variants.map((variant) => (
            <label key={variant.sku} className={variant.sku === sku ? "variant-option selected" : "variant-option"}>
              <input
                type="radio"
                name="variant"
                value={variant.sku}
                checked={variant.sku === sku}
                onChange={() => setSku(variant.sku)}
              />
              <span>{variant.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="purchase-actions">
        <label className="quantity-field">
          <span>Qty</span>
          <input
            type="number"
            min="1"
            max="10"
            value={quantity}
            onChange={(event) => setQuantity(Math.min(10, Math.max(1, Number(event.target.value) || 1)))}
          />
        </label>
        <button type="button" className="button button-primary add-to-cart" onClick={() => addItem(sku, quantity)}>
          <CheckIcon /> Add sample to cart
        </button>
      </div>
      <p className="purchase-note">No stock is reserved. This button only saves a demo line in your browser.</p>
    </div>
  );
}
