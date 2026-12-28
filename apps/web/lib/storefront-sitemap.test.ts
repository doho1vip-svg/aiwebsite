import { describe, expect, it } from "vitest";
import { getProduct } from "./catalog";
import { acceptCatalogFeed } from "./published-doba-feed";
import { indexableCatalogSlugs, sitemapPageCount, sitemapPageSize, sitemapXml } from "./storefront-sitemap";

describe("public storefront sitemaps", () => {
  it("paginates a future million catalog URLs and stays under sitemap protocol limits", () => {
    expect(sitemapPageCount(0)).toBe(0);
    expect(sitemapPageCount(sitemapPageSize + 1)).toBe(2);
    expect(sitemapPageCount(1_000_000)).toBe(50);
    const prefix = "https://pennywoot.com/products/";
    function* urls() {
      for (let index = 0; index < sitemapPageSize; index++) yield prefix + "x".repeat(1980) + index;
    }
    const body = sitemapXml("urlset", urls());
    expect(body.split("<loc>").length - 1).toBe(sitemapPageSize);
    expect(Buffer.byteLength(body)).toBeLessThan(50 * 1024 * 1024);
    expect(sitemapXml("urlset", ["https://pennywoot.com/?a=1&b=2"])).toContain("a=1&amp;b=2");
  });

  it("lists signed active catalog items, including category ancestors, and drops removed or expired entries", () => {
    const now = Math.floor(Date.now() / 1000);
    const example = {
      slug: "doba-d0100000001", category: "camping-hiking", name: "Fixture product", description: "Fixture",
      price: "12.00", photos: ["https://image.doba.com/fixture.jpg"], specifications: [], expiresAt: now + 90,
    };
    const chair = { ...example, slug: "doba-d01027r32w6" };
    expect(getProduct(chair.slug)?.dobaPreview).toBeDefined();
    expect(acceptCatalogFeed({ issuedAt: now, products: [example,
      chair, { ...example, slug: "doba-d0100000002", category: "unknown" }] }, now)).toBe(true);
    expect(indexableCatalogSlugs(now).products).toEqual([example.slug, chair.slug]);
    expect(indexableCatalogSlugs(now).categories).toContain("camping-hiking");
    expect(indexableCatalogSlugs(now + 90).products).toEqual([]);
    expect(acceptCatalogFeed({ issuedAt: now + 1, products: [chair] }, now + 1)).toBe(true);
    expect(indexableCatalogSlugs(now + 1)).toEqual({ products: [chair.slug], categories: [] });
    expect(acceptCatalogFeed({ issuedAt: now + 2, products: [] }, now + 2)).toBe(true);
    expect(indexableCatalogSlugs(now + 2).products).toEqual([]);
  });
});
