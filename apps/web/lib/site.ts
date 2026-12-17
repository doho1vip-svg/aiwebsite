import { dataset, isDemoData } from "@/lib/catalog";

const fallbackSiteUrl = "http://localhost:3000";

export const siteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "Northline Market",
  description:
    "A clearer way to compare everyday essentials: detailed specifications, useful buying guidance and honest limitations.",
  url: (process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim() || fallbackSiteUrl).replace(/\/$/, ""),
  locale: "en-US",
  indexingEnabled: process.env.INDEXING_ENABLED === "true" && !isDemoData(),
  datasetId: dataset.id,
  datasetKind: dataset.kind,
};

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}

export function robotsMetadata() {
  if (siteConfig.indexingEnabled) {
    return { index: true, follow: true };
  }
  return { index: false, follow: false, nocache: true };
}

export function pageMetadata({
  title,
  description,
  path,
  images,
}: {
  title: string;
  description: string;
  path: string;
  images?: string[];
}) {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: robotsMetadata(),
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
