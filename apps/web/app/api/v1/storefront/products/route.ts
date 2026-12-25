import { NextRequest, NextResponse } from "next/server";
import { dataset, searchProducts } from "@/lib/catalog";
import { getPublishedDoba } from "@/lib/published-doba";

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const query = request.nextUrl.searchParams.get("q") ?? undefined;
  const category = request.nextUrl.searchParams.get("category") ?? undefined;
  const published = await getPublishedDoba({ q: query, category });
  const products = [...published.products, ...searchProducts({ query, category })];
  return NextResponse.json(
    {
      data: products.map((product) => ({
        id: product.id,
        slug: product.slug,
        name: product.name,
        category: product.category,
        short_description: product.shortDescription,
        price: product.price,
        currency: dataset.currency,
        variants: product.variants,
        ...(product.dobaListing ? { kind: "doba_catalog_preview", price_kind: "preview", ship_from: "US", seller_name: product.dobaListing.sellerName }
          : product.dobaPreview ? { kind: "doba_preview", price_kind: "test", ship_from: product.dobaPreview.shipFrom } : {}),
      })),
      meta: { request_id: requestId, count: products.length, published_total: published.total, dataset: dataset.id, kind: dataset.kind, notice: dataset.notice },
    },
    { headers: { "X-Request-Id": requestId } },
  );
}
