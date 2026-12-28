import { getCategoryPath } from "@/lib/catalog";
import { getPublishedDobaCategory } from "@/lib/published-doba";
import { currentCatalogProducts } from "@/lib/published-doba-feed";
import { absoluteUrl, siteConfig } from "@/lib/site";

const namespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
const preamble = '<?xml version="1.0" encoding="UTF-8"?>';
export const sitemapPageSize = 20_000;
const maxEscapedLocationBytes = 2048;
const maxXmlBytes = 50 * 1024 * 1024;

export function sitemapPageCount(size: number): number {
  return Math.ceil(size / sitemapPageSize);
}

function escapeXml(value: string): string {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

export function sitemapXml(kind: "sitemapindex" | "urlset", urls: Iterable<string>): string {
  const tag = kind === "sitemapindex" ? "sitemap" : "url";
  const entries = [];
  for (const url of urls) {
    const location = escapeXml(url);
    if (Buffer.byteLength(location, "utf8") >= maxEscapedLocationBytes || entries.length >= 50_000) {
      throw new RangeError("Sitemap URL or entry count is outside protocol limits");
    }
    entries.push(`<${tag}><loc>${location}</loc></${tag}>`);
  }
  const body = `${preamble}<${kind} xmlns="${namespace}">${entries.join("")}</${kind}>`;
  if (Buffer.byteLength(body, "utf8") > maxXmlBytes) throw new RangeError("Sitemap exceeds the uncompressed byte limit");
  return body;
}

export function indexableCatalogSlugs(now?: number): { products: string[]; categories: string[] } {
  const products = new Set<string>();
  const categories = new Set<string>();
  for (const row of currentCatalogProducts(now)) {
    if (getPublishedDobaCategory(row, row.slug)) products.add(row.slug);

    const browseCategory = getPublishedDobaCategory(row);
    if (!browseCategory) continue;
    for (const ancestor of getCategoryPath(browseCategory)) categories.add(ancestor.slug);
  }
  return { products: [...products].sort(), categories: [...categories].sort() };
}

export function sitemapHostEnabled(request: Request): boolean {
  return siteConfig.indexingEnabled && request.headers.get("host") === new URL(siteConfig.url).host;
}

export function sitemapResponse(kind: "sitemapindex" | "urlset", urls: Iterable<string>): Response {
  return new Response(sitemapXml(kind, urls), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function* sitemapChildUrls(count: number) {
  yield absoluteUrl("/sitemap-pages.xml");
  for (let page = 1; page <= sitemapPageCount(count); page++) yield absoluteUrl(`/sitemap-products-${page}.xml`);
}
