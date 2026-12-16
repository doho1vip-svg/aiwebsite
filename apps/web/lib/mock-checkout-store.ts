import { createHash } from "node:crypto";
import type { CheckoutInput } from "@/lib/checkout";

type StoredMockOrder = {
  requestHash: string;
  response: Record<string, unknown>;
};

const globalForMockOrders = globalThis as typeof globalThis & {
  __northlineMockOrders?: Map<string, StoredMockOrder>;
};

// Development only: this store is intentionally in-memory and contains no address,
// email or payment data. A real order service must replace it with durable,
// idempotent persistence before any non-Mock checkout is enabled.
export const mockOrderStore = globalForMockOrders.__northlineMockOrders ?? new Map<string, StoredMockOrder>();

if (process.env.NODE_ENV !== "production") {
  globalForMockOrders.__northlineMockOrders = mockOrderStore;
}

export function hashCheckoutInput(input: CheckoutInput): string {
  const canonicalize = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value)
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([key, nested]) => [key, canonicalize(nested)]),
      );
    }
    return value;
  };
  const canonical = JSON.stringify(canonicalize(input));
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
