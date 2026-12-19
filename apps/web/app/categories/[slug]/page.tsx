import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductGrid } from "@/components/product-grid";
import { dobaPageSize, PublishedDobaGrid } from "@/components/published-doba-grid";
import { SortLinks } from "@/components/sort-links";
import { JsonLd, breadcrumbSchema } from "@/lib/json-ld";
import {
  getCategory,
  getCategoryPath,
  getChildCategories,
  searchProducts,
} from "@/lib/catalog";
import { pageMetadata, siteConfig } from "@/lib/site";
import { getPublishedDoba } from "@/lib/published-doba";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; page?: string }>;
};

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) return { title: "Category not found" };
  return pageMetadata({
    title: category.name,
    description: category.description,
    path: `/categories/${category.slug}`,
    indexable: siteConfig.indexingEnabled && (await getPublishedDoba({ category: category.slug, limit: 1 })).total > 0,
  });
}


export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { slug } = await params;
  const { sort = "featured", page: requestedPage } = await searchParams;
  const category = getCategory(slug);
  if (!category) notFound();

  const path = getCategoryPath(category);
  const children = getChildCategories(category.slug);
  const products = searchProducts({ category: category.slug, sort: sort as "featured" | "price-asc" | "price-desc" | "name" });
  const page = /^\d{1,5}$/.test(requestedPage ?? "") ? Math.max(1, Number(requestedPage)) : 1;
  const published = await getPublishedDoba({ category: slug, sort, offset: (page - 1) * dobaPageSize, limit: dobaPageSize });
  const crumbs = path.map((item) => ({ name: item.name, path: `/categories/${item.slug}` }));

  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Home", path: "/" }, ...crumbs])} />
      <div className="container">
        <Breadcrumbs items={crumbs} />
        <header className="page-hero">
          <span className="eyebrow">{published.total ? "Browse category" : "Sample category"}</span>
          <h1>{category.name}</h1>
          <p>{category.description}</p>
          {children.length > 0 ? (
            <div className="subcategory-row">
              {children.map((child) => (
                <Link key={child.slug} href={`/categories/${child.slug}`} className="filter-chip">{child.name}</Link>
              ))}
            </div>
          ) : null}
        </header>

        <div className="catalog-layout">
          <div className="catalog-toolbar">
            <p className="catalog-count"><strong>{products.length}</strong> sample {products.length === 1 ? "product" : "products"}</p>
            <SortLinks basePath={`/categories/${category.slug}`} current={sort} />
          </div>
          <PublishedDobaGrid data={published} page={page} path={`/categories/${slug}`} sort={sort} />
          {(products.length > 0 || !published.total) && <ProductGrid products={products} emptyMessage="This demo category does not have products yet." />}
          {!!products.length && <p className="fact-note">{products.some((product) => product.dobaPreview)
            ? "Doba listings provide the ship-from country. Live stock and shipping by ZIP code are pending verification."
            : "Sample products are illustrative and have no real stock."}</p>}
        </div>
      </div>
    </>
  );
}
