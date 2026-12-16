import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductArt } from "@/components/product-art";
import { formatPrice, products, type Product } from "@/lib/catalog";
import { pageMetadata } from "@/lib/site";

type ComparePageProps = {
  searchParams: Promise<{ products?: string; left?: string; right?: string }>;
};

export const metadata: Metadata = pageMetadata({
  title: "Compare sample products",
  description: "Compare materials, package contents, use cases and limitations side by side.",
  path: "/compare",
});

function bySlug(slug?: string): Product | undefined {
  return slug ? products.find((product) => product.slug === slug) : undefined;
}

function spec(product: Product, pattern: RegExp): string {
  return product.specs.find((item) => pattern.test(item.label))?.value ?? "Not specified";
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const params = await searchParams;
  const fromList = (params.products ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  const selected = fromList.length
    ? fromList.map(bySlug).filter((item): item is Product => Boolean(item)).slice(0, 4)
    : [bySlug(params.left) ?? products[0], bySlug(params.right) ?? products[1]].filter((item): item is Product => Boolean(item));
  const left = selected[0] ?? products[0];
  const right = selected[1] ?? products[1];

  return (
    <div className="container">
      <Breadcrumbs items={[{ name: "Compare" }]} />
      <header className="page-hero">
        <span className="eyebrow">Side-by-side context</span>
        <h1>Compare the details.</h1>
        <p>Select two sample products to compare. This table uses only the visible demo specifications; “Not specified” means the value is absent, not assumed to match.</p>
      </header>

      <form action="/compare" method="get" className="catalog-toolbar" style={{ justifyContent: "flex-start" }}>
        <label>
          <span className="sr-only">First product</span>
          <select name="left" className="sort-select" defaultValue={left.slug}>
            {products.map((product) => <option key={product.slug} value={product.slug}>{product.name}</option>)}
          </select>
        </label>
        <span>vs.</span>
        <label>
          <span className="sr-only">Second product</span>
          <select name="right" className="sort-select" defaultValue={right.slug}>
            {products.map((product) => <option key={product.slug} value={product.slug}>{product.name}</option>)}
          </select>
        </label>
        <button type="submit" className="button button-primary" style={{ minHeight: 38 }}>Compare</button>
      </form>

      <div className="compare-table-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col">Detail</th>
              {[left, right].map((product) => (
                <th scope="col" key={product.id}>
                  <ProductArt art={product.art} alt="" />
                  <Link href={`/products/${product.slug}`} className="compare-product-name">{product.name}</Link>
                  <Link href={`/products/${product.slug}`} className="button button-secondary">View product</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Illustrative price</th><td>{formatPrice(left.price)}</td><td>{formatPrice(right.price)}</td></tr>
            <tr><th scope="row">Best for</th><td>{left.useCases.join(", ")}</td><td>{right.useCases.join(", ")}</td></tr>
            <tr><th scope="row">Material</th><td>{spec(left, /material|body/i)}</td><td>{spec(right, /material|body/i)}</td></tr>
            <tr><th scope="row">Dimensions / capacity</th><td>{spec(left, /dimension|capacity/i)}</td><td>{spec(right, /dimension|capacity/i)}</td></tr>
            <tr><th scope="row">Package</th><td>{spec(left, /package|included/i)}</td><td>{spec(right, /package|included/i)}</td></tr>
            <tr><th scope="row">What is included</th><td>{left.includes.join("; ")}</td><td>{right.includes.join("; ")}</td></tr>
            <tr><th scope="row">Limitations</th><td>{left.limitations.join("; ")}</td><td>{right.limitations.join("; ")}</td></tr>
            <tr><th scope="row">Demo SKUs</th><td>{left.variants.map((variant) => variant.sku).join(", ")}</td><td>{right.variants.map((variant) => variant.sku).join(", ")}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="fact-note" style={{ margin: "24px 0 80px" }}>All comparison values are synthetic and unverified. No match score, supplier equivalence or procurement eligibility is implied.</p>
    </div>
  );
}
