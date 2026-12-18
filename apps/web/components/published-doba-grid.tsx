import Link from "next/link";
import { ProductGrid } from "@/components/product-grid";
import type { Product } from "@/lib/catalog";

export const dobaPageSize = 24;

export function PublishedDobaGrid({ data, page, path, query = "", category = "", sort = "" }: {
  data: { products: Product[]; total: number };
  page: number;
  path: string;
  query?: string;
  category?: string;
  sort?: string;
}) {
  const pages = Math.ceil(data.total / dobaPageSize);
  if (!data.total) return null;

  function href(nextPage: number) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (category) params.set("category", category);
    if (sort) params.set("sort", sort);
    if (nextPage > 1) params.set("page", String(nextPage));
    return params.size ? `${path}?${params}` : path;
  }
  return (
    <section aria-label="Doba catalog previews" className="doba-catalog-section">
      <div className="catalog-toolbar">
        <h2>Doba catalog previews</h2>
        <p className="catalog-count">{data.total.toLocaleString("en-US")} products</p>
      </div>
      <ProductGrid products={data.products} emptyMessage="Inventory availability changed. Return to the first page to see what’s available." />
      {pages > 1 && <nav className="catalog-page-links" aria-label="Doba catalog pages">
        {page > 1 && <Link className="button button-secondary" href={href(Math.min(pages, page - 1))}>Previous</Link>}
        <span>Page {page} of {pages}</span>
        {page < pages && <Link className="button button-secondary" href={href(page + 1)}>Next</Link>}
      </nav>}
    </section>
  );
}
