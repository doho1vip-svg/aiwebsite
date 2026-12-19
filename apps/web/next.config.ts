import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async rewrites() {
    return [{ source: "/sitemap-:part.xml", destination: "/sitemap-files/:part" }];
  },
  async headers() {
    return [
      {
        source: "/:privatePath(admin|api|cart|checkout|order|orders|account|customer|customers|user|users|login|register|me|auth|wishlist)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "northline-market-t445\\.onrender\\.com" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
