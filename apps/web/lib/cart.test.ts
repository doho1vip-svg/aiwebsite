import { describe, expect, it } from "vitest";
import { cartSubtotal, normalizeQuantity, resolveCartLines } from "./cart";

describe("cart calculations", () => {
  it("calculates line totals from the catalog", () => {
    const lines = resolveCartLines([{ sku: "DEMO-KIT-001-NAT", quantity: 2 }]);
    expect(lines[0].lineTotal).toBe("69.98");
    expect(cartSubtotal(lines)).toBe("69.98");
  });

  it("rejects non-integer, zero and excessive quantities", () => {
    expect(() => normalizeQuantity(1.5)).toThrow(RangeError);
    expect(() => normalizeQuantity(0)).toThrow(RangeError);
    expect(() => normalizeQuantity(11)).toThrow(RangeError);
  });

  it("rejects unknown SKUs instead of inventing a price", () => {
    expect(() => resolveCartLines([{ sku: "NOT-REAL", quantity: 1 }])).toThrow("Unknown demo SKU");
  });
});
