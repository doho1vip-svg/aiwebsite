import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductGrid } from "@/components/product-grid";
import { dobaPageSize, PublishedDobaGrid } from "@/components/published-doba-grid";
import { getPublishedDoba } from "@/lib/published-doba";
import { SortLinks } from "@/components/sort-links";
import { categories, getCategory, searchProducts } from "@/lib/catalog";
import { pageMetadata } from "@/lib/site";

type SearchPageProps = {
  searchParams: Promise<{ q?: string; category?: string; sort?: string; page?: string }>;
};

export const metadata: Metadata = pageMetadata({
  title: "Search the catalog",
  description: "Search product names, materials, dimensions, package contents, use cases and limitations.",
  path: "/search",
});

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const requestedCategory = params.category ?? "";
  const category = getCategory(requestedCategory) ? requestedCategory : undefined;
  const sort = params.sort ?? "featured";
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  const published = await getPublishedDoba({ q: query, category, sort, offset: (page - 1) * dobaPageSize, limit: dobaPageSize });
  const products = searchProducts({
    query,
    category,
    sort: sort as "featured" | "price-asc" | "price-desc" | "name",
  });

  return (
    <div className="container">
      <Breadcrumbs items={[{ name: "Search" }]} />
      <header className="page-hero">
        <span className="eyebrow">Catalog search</span>
        <h1>{query ? `Results for “${query}”` : "Browse the catalog"}</h1>
        <p>Search by product name, material, size, or use.</p>
      </header>

      <form action="/search" method="get" className="catalog-search" role="search">
        <label className="sr-only" htmlFor="search-q">Search products</label>
        <input id="search-q" name="q" type="search" defaultValue={query} placeholder="Search materials, sizes, use cases…" />
        <select name="category" aria-label="Category" defaultValue={category ?? ""}>
          <option value="">All categories</option>
          {categories.filter((item) => !item.parent).map((item) => (
            <option key={item.slug} value={item.slug}>{item.name}</option>
          ))}
          {categories.filter((item) => item.parent).map((item) => (
            <option key={item.slug} value={item.slug}>{item.name}</option>
          ))}
        </select>
        <button type="submit" className="button button-primary">Search</button>
      </form>

      <div className="catalog-layout">
        <div className="catalog-toolbar">
          <p className="catalog-count"><strong>{published.total + products.length}</strong> {published.total + products.length === 1 ? "result" : "results"}</p>
          <SortLinks basePath="/search" query={query} category={category} current={sort} />
        </div>
        <PublishedDobaGrid data={published} page={page} path="/search" query={query} category={category} sort={sort} />
        {page === 1 && (products.length > 0 || !published.total) && <ProductGrid products={products} />}
      </div>
    </div>
  );
}
