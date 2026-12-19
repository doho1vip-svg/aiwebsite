import { indexableCatalogSlugs, sitemapChildUrls, sitemapHostEnabled, sitemapResponse } from "@/lib/storefront-sitemap";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  if (!sitemapHostEnabled(request)) return sitemapResponse("urlset", []);
  return sitemapResponse("sitemapindex", sitemapChildUrls(indexableCatalogSlugs().products.length));
}
