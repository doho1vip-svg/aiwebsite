import { describe, expect, it } from "vitest";
import { acceptCatalogFeed, currentCatalogProducts, feedSchema } from "./published-doba-feed";

const sample = {
  slug: "doba-dtest1",
  category: "kitchen-dining",
  name: "Test catalog mug",
  description: "A sample mug",
  price: "12.00",
  photos: ["https://image.doba.com/example/mug.jpg"],
  specifications: [],
  expiresAt: 10_250,
};

describe("signed Doba feed storage", () => {
  it("expires products separately, rejects replay, and accepts an empty catalogue", () => {
    expect(acceptCatalogFeed({ issuedAt: 10_000, products: [sample] }, 10_001)).toBe(true);
    expect(currentCatalogProducts(10_249)).toEqual([sample]);
    expect(currentCatalogProducts(10_250)).toEqual([]);
    expect(acceptCatalogFeed({ issuedAt: 10_000, products: [] }, 10_002)).toBe(false);
    expect(acceptCatalogFeed({ issuedAt: 10_001, products: [sample, sample] }, 10_002)).toBe(false);
    expect(acceptCatalogFeed({ issuedAt: 10_001, products: [{ ...sample, expiresAt: 11_000 }] }, 10_002)).toBe(false);
    expect(acceptCatalogFeed({ issuedAt: 10_003, products: [] }, 10_003)).toBe(true);
    expect(currentCatalogProducts(10_004)).toEqual([]);
  });

  it("rejects unapproved image hosts and nonpublic fields", () => {
    expect(feedSchema.safeParse({ issuedAt: 10_000, products: [sample] }).success).toBe(true);
    expect(feedSchema.safeParse({ issuedAt: 10_000, products: [{ ...sample, cost: "8.00" }] }).success).toBe(false);
    expect(feedSchema.safeParse({
      issuedAt: 10_000,
      products: [{ ...sample, photos: ["https://unsafe.example/mug.jpg"] }],
    }).success).toBe(false);
  });
});
