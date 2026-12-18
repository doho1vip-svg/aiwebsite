import { z } from "zod";

const productSchema = z.object({
  slug: z.string().regex(/^doba-d[0-9a-z]{4,23}$/),
  category: z.string().min(1).max(60),
  name: z.string().min(1).max(150),
  description: z.string().min(1).max(3000),
  price: z.string().regex(/^(?:0|[1-9]\d{0,6})\.\d{2}$/).refine((price) => price !== "0.00"),
  photos: z.array(z.url({ protocol: /^https$/, hostname: /^image\.doba\.com$/ }).max(2048)).min(1).max(16),
  specifications: z.array(z.object({ label: z.string().max(60), value: z.string().max(180) }).strict()).max(12),
}).strict();

export const feedSchema = z.object({
  issuedAt: z.number().int().positive(),
  products: z.array(productSchema.extend({ expiresAt: z.number().int().positive() })).max(10_000),
}).strict();

export type CatalogFeed = z.infer<typeof feedSchema>;
export type FeedProduct = CatalogFeed["products"][number];

const slot = globalThis as typeof globalThis & { pennywootDobaFeed?: CatalogFeed };

export function acceptCatalogFeed(feed: CatalogFeed, now: number): boolean {
  if (feed.issuedAt < now - 120 || feed.issuedAt > now + 20 ||
      feed.issuedAt <= (slot.pennywootDobaFeed?.issuedAt ?? 0) ||
      feed.products.some((item) => item.expiresAt > feed.issuedAt + 300)) return false;

  if (new Set(feed.products.map((item) => item.slug)).size !== feed.products.length) return false;
  slot.pennywootDobaFeed = feed;
  return true;
}

export function currentCatalogProducts(now = Math.floor(Date.now() / 1000)): FeedProduct[] {
  return slot.pennywootDobaFeed?.products.filter((item) => item.expiresAt > now) ?? [];
}
