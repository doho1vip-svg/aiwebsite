import { describe, expect, it } from "vitest";
import {
  categories,
  formatPrice,
  getCategoryProducts,
  getProduct,
  getProductBySku,
  products,
  searchProducts,
} from "./catalog";

describe("demo catalog", () => {
  it("contains internally consistent synthetic products and unique SKUs", () => {
    const synthetic = products.filter((product) => !product.dobaPreview);
    expect(synthetic).toHaveLength(12);
    const skus = new Set<string>();
    for (const product of products) {
      expect(product.price).toMatch(/^\d+\.\d{2}$/);
      expect(product.name.length).toBeGreaterThan(3);
      if (!product.dobaPreview) expect(product.faqs.length).toBeGreaterThan(0);
      expect(product.specs.length).toBeGreaterThan(0);
      expect(product.limitations.length).toBeGreaterThan(0);
      expect(categories.some((category) => category.slug === product.category)).toBe(true);
      for (const variant of product.variants) {
        expect(skus.has(variant.sku)).toBe(false);
        skus.add(variant.sku);
      }
    }
  });

  it("includes only US-sourced candidates in the camping preview and preserves unknown delivery", () => {
    const candidates = getCategoryProducts("camping-hiking");
    expect(candidates).toHaveLength(7);
    expect(candidates.every(({ dobaPreview, price, variants }) =>
      dobaPreview?.shipFrom === "US" && price === "10.00" &&
      variants[0].sku === `DEMO-DOBA-${dobaPreview.itemNumber}`,
    )).toBe(true);
    expect(getProduct("doba-d01027hzvkg")?.dobaPreview?.deliveryDays).toBeNull();
  });

  it("formats USD prices with cents", () => {
    expect(formatPrice("39.99")).toBe("$39.99");
  });

  it("includes child categories in parent category listings", () => {
    const homeProducts = getCategoryProducts("home-living");
    expect(homeProducts.length).toBe(3);
    expect(homeProducts.every((product) => ["kitchen-dining", "home-organization"].includes(product.category))).toBe(true);
  });

  it("searches visible facts and supports price sorting", () => {
    const cableResults = searchProducts({ query: "adhesive cable" });
    expect(cableResults.map((product) => product.slug)).toContain("desk-cable-management-kit");
    expect(searchProducts({ query: "not-a-real-material" })).toHaveLength(0);
    const sorted = searchProducts({ sort: "price-asc" });
    expect(Number(sorted[0].price)).toBeLessThanOrEqual(Number(sorted.at(-1)!.price));
  });

  it("resolves variants and misses unknown SKUs safely", () => {
    const product = getProduct("packing-cube-set")!;
    const sku = product.variants[0].sku;
    expect(getProductBySku(sku)?.product.id).toBe(product.id);
    expect(getProductBySku("UNKNOWN-SKU")).toBeUndefined();
    expect(getProduct("missing")).toBeUndefined();
  });
});
