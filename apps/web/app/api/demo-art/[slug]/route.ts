import { NextRequest, NextResponse } from "next/server";
import { getProduct } from "@/lib/catalog";

type RouteContext = { params: Promise<{ slug: string }> };

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { slug } = await context.params;
  const product = getProduct(slug);
  if (!product || product.dobaPreview) return new Response("Not found", { status: 404 });

  const name = escapeXml(product.name);
  const alt = escapeXml(product.imageAlt);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="960" viewBox="0 0 1200 960" role="img" aria-label="${alt}">
  <rect width="1200" height="960" fill="#edf0e6"/>
  <circle cx="960" cy="190" r="210" fill="#dfe7d9"/>
  <rect x="120" y="150" width="960" height="600" rx="42" fill="#fffdf8" stroke="#dedbd0" stroke-width="4"/>
  <circle cx="600" cy="345" r="105" fill="#173f35"/>
  <path d="M552 402V288h22l52 70v-70h23v114h-22l-52-70v70Z" fill="#fbf8f1"/>
  <text x="600" y="535" text-anchor="middle" font-family="Georgia,serif" font-size="54" fill="#1c2923">${name}</text>
  <text x="600" y="600" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" letter-spacing="4" fill="#a94b2d">SYNTHETIC DEMO PRODUCT</text>
  <text x="600" y="670" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" fill="#657068">Original placeholder artwork · not a real product photo</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
