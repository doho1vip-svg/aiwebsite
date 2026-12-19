import { dataset, isDemoData } from "@/lib/catalog";
import { siteName } from "@/lib/brand";

const fallbackSiteUrl = "http://localhost:3000";
const publicSiteUrl = "https://pennywoot.com";
const productionStorefront = process.env.RENDER === "true" &&
  process.env.RENDER_EXTERNAL_URL?.replace(/\/$/, "") === "https://northline-market-t445.onrender.com";

export const siteConfig = {
  name: siteName,
  description:
    "A clearer way to compare everyday essentials: detailed specifications, useful buying guidance and honest limitations.",
  url: (productionStorefront ? publicSiteUrl :
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim() || fallbackSiteUrl).replace(/\/$/, ""),
  locale: "en-US",
  indexingEnabled: productionStorefront ? process.env.PENNYWOOT_DISABLE_INDEXING !== "true" :
    process.env.INDEXING_ENABLED === "true" && !isDemoData(),
  datasetId: dataset.id,
  datasetKind: dataset.kind,
};

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}

export function robotsMetadata(indexable = false) {
  if (siteConfig.indexingEnabled && indexable) {
    return { index: true, follow: true };
  }
  return { index: false, follow: false, nocache: true };
}

export function pageMetadata({
  title,
  description,
  path,
  images,
  indexable = false,
}: {
  title: string;
  description: string;
  path: string;
  images?: string[];
  indexable?: boolean;
}) {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: robotsMetadata(indexable),
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      type: "website" as const,
      ...(images?.length ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      ...(images?.length ? { images } : {}),
    },
  };
}
