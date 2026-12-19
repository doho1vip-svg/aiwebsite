import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

const privatePaths = ["/admin", "/api", "/cart", "/checkout", "/order", "/account", "/customer",
  "/user", "/login", "/register", "/me", "/auth", "/wishlist"];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host");
  if (!siteConfig.indexingEnabled || host !== new URL(siteConfig.url).host) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: [
      ...["Googlebot", "Bingbot", "OAI-SearchBot", "*"].map((userAgent) =>
        ({ userAgent, allow: "/", disallow: privatePaths })),
      { userAgent: "GPTBot", disallow: "/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
