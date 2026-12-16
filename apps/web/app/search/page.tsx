import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductGrid } from "@/components/product-grid";
import { SortLinks } from "@/components/sort-links";
import { categories, getCategory, searchProducts } from "@/lib/catalog";
import { pageMetadata } from "@/lib/site";

type SearchPageProps = {
  searchParams: Promise<{ q?: string; category?: string; sort?: string }>;
};

export const metadata: Metadata = pageMetadata({
  title: "Search the catalog",
  description: "Search product names, materials, dimensions, package contents, use cases and limitations.",
  path: "/search",
});

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const requestedCategory = params.category ?? "";
  const category = getCategory(requestedCategory) ? requestedCategory : undefined;
  const sort = params.sort ?? "featured";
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
        <h1>{query ? `Results for “${query}”` : "Find the details that matter."}</h1>
        <p>Search visible product information, including materials, dimensions, contents and limitations. This is keyword search over the demo catalog; natural-language retrieval will be added with the production search service.</p>
      </header>

      <form action="/search" method="get" className="hero-search" role="search" style={{ marginBottom: 28 }}>
        <label className="sr-only" htmlFor="search-q">Search products</label>
        <input id="search-q" name="q" type="search" defaultValue={query} placeholder="Search materials, sizes, use cases…" />
        <select name="category" aria-label="Category" defaultValue={category ?? ""} style={{ border: 0, background: "transparent", maxWidth: 170 }}>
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
          <p className="catalog-count"><strong>{products.length}</strong> sample {products.length === 1 ? "result" : "results"}</p>
          <SortLinks basePath="/search" query={query} category={category} current={sort} />
        </div>
        <ProductGrid products={products} />
      </div>
    </div>
  );
}
