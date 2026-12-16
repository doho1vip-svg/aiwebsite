import { describe, expect, it } from "vitest";
import { productSchema } from "./json-ld";
import { getProduct } from "./catalog";
import { siteConfig } from "./site";

describe("SEO safeguards", () => {
  it("does not enable indexing for synthetic products", () => {
    expect(siteConfig.datasetKind).toBe("synthetic_demo");
    expect(siteConfig.indexingEnabled).toBe(false);
  });

  it("omits fake offers, ratings, GTIN and brand claims from demo Product JSON-LD", () => {
    const schema = productSchema(getProduct("bamboo-cutting-board-set")!);
    expect(schema).not.toHaveProperty("offers");
    expect(schema).not.toHaveProperty("aggregateRating");
    expect(schema).not.toHaveProperty("gtin");
    expect(schema).not.toHaveProperty("brand");
  });
});
