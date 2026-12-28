import { z } from "zod";
import Decimal from "decimal.js";
import { connection } from "next/server";
import { categories, getCategory, getCategoryPath, getProduct, type Product } from "@/lib/catalog";
import { currentCatalogProducts, type FeedProduct } from "@/lib/published-doba-feed";

const listSchema = z.object({
  total: z.number().int().nonnegative(),
  data: z.array(z.object({
    slug: z.string().regex(/^doba-d[0-9a-z]{4,23}$/),
    category: z.string(),
    name: z.string().min(1),
    description: z.string().min(1),
    price: z.string().regex(/^\d+\.\d{2}$/),
    seller_name: z.literal("pennywoot").optional(),
    photos: z.array(z.url({ protocol: /^https$/, hostname: /^image\.doba\.com$/ })).min(1),
    specifications: z.array(z.object({ label: z.string(), value: z.string() })),
  })),
});

type Options = {
  q?: string;
  category?: string;
  offset?: number;
  limit?: number;
  sort?: string;
  match?: "all" | "any";
  item?: string;
};

function toProduct(row: z.infer<typeof listSchema>["data"][number]): Product {
  const summary = row.description.trim();
  const firstParagraph = summary.split(/\n\n/)[0];
  return {
    id: row.slug,
    slug: row.slug,
    category: row.category,
    name: row.name,
    shortDescription: firstParagraph.length <= 180 ? firstParagraph : firstParagraph.slice(0, 177).trimEnd() + "…",
    summary,
    price: row.price,
    art: "supplier-preview",
    imageAlt: row.name,
    demoShippingDays: "Unavailable",
    features: [],
    specs: row.specifications.filter(({ label, value }) =>
      label.trim().toLowerCase() !== "brand" || value.trim().toLowerCase() !== "doba"),
    includes: [],
    useCases: [],
    limitations: [],
    faqs: [],
    variants: [],
    dobaListing: { sellerName: row.seller_name ?? "pennywoot", photos: row.photos },
  };
}

export function getPublishedDobaCategory(row: FeedProduct, requestedSlug?: string | null) {
  if (row.slug !== requestedSlug && getProduct(row.slug)) return undefined;
  return getCategory(row.category);
}

export async function getPublishedDoba(options: Options = {}): Promise<{ products: Product[]; total: number }> {
  const empty = { products: [], total: 0 };
  if (process.env.RENDER === "true" || process.env.PENNYWOOT_CATALOG_RECEIVER === "1") {
    await connection();
    const allowed = options.category ? new Set(categories.filter((category) =>
      getCategoryPath(category).some(({ slug }) => slug === options.category)).map(({ slug }) => slug)) : null;
    const terms = (options.q ?? "").slice(0, 150).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 10);
    const itemSlug = options.item ? `doba-${options.item.toLowerCase()}` : null;
    const rows = currentCatalogProducts().filter((row) => {
      if ((itemSlug && itemSlug !== row.slug) || (allowed && !allowed.has(row.category)) || !getPublishedDobaCategory(row, itemSlug)) return false;
      if (!terms.length) return true;
      const text = `${row.name} ${row.description}`.toLowerCase();
      return options.match === "any" ? terms.some((term) => text.includes(term)) : terms.every((term) => text.includes(term));
    });
    if (options.match === "any" && terms.length) {
      const matches = new Map(rows.map((row) => {
        const name = row.name.toLowerCase();
        const description = row.description.toLowerCase();
        const score = terms.reduce((sum, term) => sum + (name.includes(term) ? 3 : 0) + (description.includes(term) ? 1 : 0), 0);
        return [row.slug, score];
      }));
      rows.sort((a, b) => matches.get(b.slug)! - matches.get(a.slug)!);
    }
    if (options.sort === "name") rows.sort((a, b) => a.name.localeCompare(b.name));
    if (options.sort === "price-asc") rows.sort((a, b) => new Decimal(a.price).comparedTo(b.price));
    if (options.sort === "price-desc") rows.sort((a, b) => new Decimal(b.price).comparedTo(a.price));
    const start = options.offset ?? 0;
    return { total: rows.length, products: rows.slice(start, start + (options.limit ?? 24)).map(toProduct) };
  }
  if (process.env.NORTHLINE_ADMIN_LOCAL !== "1") return empty;
  const params = new URLSearchParams();
  if (options.category) {
    const descendants = categories.filter((entry) => getCategoryPath(entry).some(({ slug }) => slug === options.category));
    if (!descendants.length) return empty;
    params.set("category", descendants.map(({ slug }) => slug).join(","));
  }
  if (options.q) params.set("q", options.q.slice(0, 150));
  if (options.offset) params.set("offset", String(options.offset));
  if (options.limit) params.set("limit", String(options.limit));
  if (options.item) params.set("item", options.item);
  if (options.match) params.set("match", options.match);
  if (["price-asc", "price-desc", "name"].includes(options.sort ?? "")) params.set("sort", options.sort!);
  try {
    const response = await fetch(`http://127.0.0.1:8000/api/v1/storefront/doba-publications?${params}`, {
      cache: "no-store", signal: AbortSignal.timeout(2200), redirect: "error",
    });
    if (!response.ok) return empty;
    const parsed = listSchema.safeParse(await response.json());
    if (!parsed.success) return empty;
    return { total: parsed.data.total, products: parsed.data.data.filter((row) => getCategory(row.category)).map(toProduct) };
  } catch {
    return empty;
  }
}

export async function getPublishedDobaProduct(slug: string): Promise<Product | undefined> {
  if (!/^doba-d[0-9a-z]{4,23}$/.test(slug)) return undefined;
  return (await getPublishedDoba({ item: slug.slice(5).toUpperCase(), limit: 1 })).products[0];
}
