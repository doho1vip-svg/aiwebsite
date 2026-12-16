import type { MetadataRoute } from "next";
import { getRootCategories, products } from "@/lib/catalog";
import { guides } from "@/lib/guides";
import { infoPages } from "@/lib/info-pages";
import { absoluteUrl, siteConfig } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteConfig.indexingEnabled) return [];
  const lastModified = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/search"), lastModified, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/guides"), lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/compare"), lastModified, changeFrequency: "weekly", priority: 0.5 },
    ...infoPages.map((page) => ({ url: absoluteUrl(`/${page.slug}`), lastModified, changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
  const categoryPages: MetadataRoute.Sitemap = getRootCategories().map((category) => ({
    url: absoluteUrl(`/categories/${category.slug}`), lastModified, changeFrequency: "weekly", priority: 0.7,
  }));
  const productPages: MetadataRoute.Sitemap = products.map((product) => ({
    url: absoluteUrl(`/products/${product.slug}`), lastModified, changeFrequency: "weekly", priority: 0.9,
  }));
  const guidePages: MetadataRoute.Sitemap = guides.map((guide) => ({
    url: absoluteUrl(`/guides/${guide.slug}`), lastModified, changeFrequency: "monthly", priority: 0.6,
  }));
  return [...staticPages, ...categoryPages, ...productPages, ...guidePages];
}
