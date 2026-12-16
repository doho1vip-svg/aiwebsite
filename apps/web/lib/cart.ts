import Decimal from "decimal.js";
import { getProductBySku, type Product, type ProductVariant } from "@/lib/catalog";

export const MAX_QUANTITY = 10;

export type CartLineInput = { sku: string; quantity: number };
export type ResolvedCartLine = {
  sku: string;
  quantity: number;
  product: Product;
  variant: ProductVariant;
  lineTotal: string;
};

export function normalizeQuantity(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_QUANTITY) {
    throw new RangeError(`Quantity must be an integer from 1 to ${MAX_QUANTITY}.`);
  }
  return value;
}

export function calculateLineTotal(unitPrice: string, quantity: number): string {
  return new Decimal(unitPrice).times(normalizeQuantity(quantity)).toFixed(2);
}

export function resolveCartLines(lines: CartLineInput[]): ResolvedCartLine[] {
  return lines.map((line) => {
    const quantity = normalizeQuantity(line.quantity);
    const match = getProductBySku(line.sku);
    if (!match) throw new Error(`Unknown demo SKU: ${line.sku}`);
    return {
      sku: line.sku,
      quantity,
      product: match.product,
      variant: match.variant,
      lineTotal: calculateLineTotal(match.product.price, quantity),
    };
  });
}

export function cartSubtotal(lines: ResolvedCartLine[]): string {
  return lines
    .reduce((total, line) => total.plus(line.lineTotal), new Decimal(0))
    .toFixed(2);
}
