import Link from "next/link";
import { formatPrice, type Product } from "@/lib/catalog";
import { ProductArt } from "@/components/product-art";
import { ProductVisual } from "@/components/product-visual";
import { ArrowIcon } from "@/components/icons";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const photo = product.dobaPreview?.approvedPhoto;
  return (
    <article className="product-card">
      <Link href={`/products/${product.slug}`} className="product-card-art" aria-label={`View ${product.name}`}>
        {photo
          ? <ProductVisual art={product.art} alt={product.imageAlt} photo={{ src: photo.src, alt: product.name }} />
          : <ProductArt art={product.art} alt={product.imageAlt} />}
        <span className="sample-badge">{product.dobaPreview ? "US ship-from" : "Sample"}</span>
      </Link>
      <div className="product-card-body">
        <p className="product-card-category">{product.dobaPreview ? "Doba preview" : "Demo catalog"}</p>
        <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3>
        <p className="product-card-description">{product.shortDescription}</p>
        <div className="product-card-price">
          <strong>{formatPrice(product.price)}</strong>
          <span>{product.dobaPreview ? "test checkout price" : "illustrative price"}</span>
        </div>
        <Link href={`/products/${product.slug}`} className="product-card-link">
          View specifications <ArrowIcon size={16} />
        </Link>
      </div>
    </article>
  );
}
