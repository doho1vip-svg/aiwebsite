import { NextRequest, NextResponse } from "next/server";
import { getProduct } from "@/lib/catalog";
import { getPublishedDobaProduct } from "@/lib/published-doba";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { slug } = await context.params;
  const product = getProduct(slug) ?? await getPublishedDobaProduct(slug);
  if (!product) {
    return NextResponse.json(
      { code: "product_not_found", detail: "No demo product exists with this slug." },
      { status: 404 },
    );
  }
  return NextResponse.json({
    data: product,
    meta: product.dobaListing ? { kind: "doba_catalog_preview", price_kind: "preview" }
      : product.dobaPreview ? { kind: "doba_preview", price_kind: "test" } : { kind: "synthetic_demo" },
  });
}
