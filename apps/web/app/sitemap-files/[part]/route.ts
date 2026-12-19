import { absoluteUrl } from "@/lib/site";
import { indexableCatalogSlugs, sitemapHostEnabled, sitemapPageSize, sitemapResponse } from "@/lib/storefront-sitemap";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ part: string }> }) {
  const { part } = await params;
  if (!sitemapHostEnabled(request)) return new Response(null, { status: 404 });
  const { products, categories } = indexableCatalogSlugs();
  if (part === "pages") {
    return sitemapResponse("urlset", [absoluteUrl("/"), ...categories.map((slug) => absoluteUrl(`/categories/${slug}`))]);
  }
  const page = /^products-([1-9]\d{0,5})$/.exec(part);
  if (!page) return new Response(null, { status: 404 });
  const start = (Number(page[1]) - 1) * sitemapPageSize;
  if (start >= products.length) return new Response(null, { status: 404 });
  return sitemapResponse("urlset", products.slice(start, start + sitemapPageSize)
    .map((slug) => absoluteUrl(`/products/${slug}`)));
}
