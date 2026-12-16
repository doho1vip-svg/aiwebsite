import type { Product } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";

export function ProductGrid({ products, emptyMessage = "No products match those filters." }: { products: Product[]; emptyMessage?: string }) {
  if (products.length === 0) {
    return (
      <div className="empty-state">
        <h2>No matching samples</h2>
        <p>{emptyMessage} Try a broader search or browse all categories.</p>
      </div>
    );
  }
  return (
    <div className="product-grid">
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}
