import { headers } from "next/headers";
import { isPublicSandboxPilot, sandboxConfig, sandboxPilot } from "@/lib/paypal-sandbox";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/add-to-cart";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductArt } from "@/components/product-art";
import { ProductDescription } from "@/components/product-description";
import { ProductGallery } from "@/components/product-gallery";
import { ProductGrid } from "@/components/product-grid";
import { SectionHeading } from "@/components/section-heading";
import { JsonLd, breadcrumbSchema, productSchema } from "@/lib/json-ld";
import {
  formatPrice,
  getCategory,
  getCategoryPath,
  getProduct,
  getRelatedProducts,
} from "@/lib/catalog";
import { pageMetadata } from "@/lib/site";
import { getPublishedDobaProduct } from "@/lib/published-doba";

type ProductPageProps = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedDobaProduct(slug) ?? getProduct(slug);
  if (!product) return { title: "Product not found" };
  return pageMetadata({
    title: product.name,
    description: product.shortDescription,
    path: `/products/${product.slug}`,
    indexable: Boolean(product.dobaListing),
    images: product.dobaListing?.photos.slice(0, 1) ?? (product.dobaPreview ? undefined : [`/api/demo-art/${product.slug}`]),
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getPublishedDobaProduct(slug) ?? getProduct(slug);
  if (!product) notFound();
  const showSandboxPilot = product.slug === sandboxPilot.slug &&
    (isPublicSandboxPilot((await headers()).get("host") ?? "") ||
      sandboxConfig()?.publicPilot === false);
  const preview = product.dobaPreview;
  const photo = preview?.approvedPhoto;
  const photos = product.dobaListing?.photos ?? (photo ? [...new Set([photo.src, ...(photo.gallery ?? [])])] : []);

  const category = getCategory(product.category);
  const categoryPath = category ? getCategoryPath(category) : [];
  const related = getRelatedProducts(product, 4);
  const breadcrumbs = [
    ...categoryPath.map((item) => ({ name: item.name, path: `/categories/${item.slug}` })),
    { name: product.name },
  ];
  const breadcrumbData = breadcrumbSchema([{ name: "Home", path: "/" }, ...breadcrumbs]);
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: product.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <>
      <JsonLd data={preview || product.dobaListing ? breadcrumbData : [productSchema(product, category), breadcrumbData, faqSchema]} />
      <div className="container">
        <Breadcrumbs items={breadcrumbs} />
        <div className="pdp">
          <div className="pdp-grid">
            {preview || product.dobaListing ? (
              <ProductGallery photos={photos} productName={product.name} art={product.art} alt={product.imageAlt} />
            ) : (
              <div className="pdp-gallery">
                <ProductArt art={product.art} alt={product.imageAlt} />
                <p className="pdp-gallery-note">Original illustrative artwork for this synthetic demo. It is not a photograph of a real product.</p>
              </div>
            )}

            <div className="pdp-info">
              <div className="pdp-kicker">
                <span>{product.dobaListing ? `Store: ${product.dobaListing.sellerName}` : "pennywoot"}</span>
                {category ? <span>· <Link href={`/categories/${category.slug}`}>{category.name}</Link></span> : null}
              </div>
              <h1>{product.name}</h1>
              <p className="pdp-short">{product.shortDescription}</p>
              <div className="pdp-price">
                <strong>{formatPrice(product.price)}</strong>
                <span>{product.dobaListing ? "Catalog preview price · USD" : preview ? "Test checkout price · USD" : "Illustrative USD price · not a real offer"}</span>
              </div>
              {product.summary !== product.shortDescription && <ProductDescription text={product.summary} />}

              {product.dobaListing ? <p className="fact-note">This product is available to browse. Ordering is currently unavailable.</p> : <AddToCart product={product} />}
              {showSandboxPilot && (
                <Link href={sandboxPilot.checkoutPath} className="button button-primary">
                  Buy now · PayPal Sandbox
                </Link>
              )}

              <div className="demo-shipping">
                <div>
                  <strong>{preview || product.dobaListing ? "Listed ship-from: United States" : `Delivery example: ${product.demoShippingDays}`}</strong>
                  <span>{product.dobaListing ? "Delivery estimates depend on the shipping address." : preview
                    ? `Doba lists ${preview.processingBusinessDays} business days for processing. ${preview.deliveryDays ? `Estimated delivery: ${preview.deliveryDays}.` : "Delivery estimate unavailable."}`
                    : "Not a delivery promise. Real ETA requires verified warehouse, inventory and address data."}</span>
                </div>
              </div>
            </div>
          </div>

          {(!product.dobaListing || product.specs.length > 0) && <div className="pdp-section-grid">
            <div className="pdp-content">
              {product.features.length > 0 && <section aria-labelledby="key-features">
                <h2 id="key-features">What stands out</h2>
                <ul className="feature-list">
                  {product.features.map((feature) => <li key={feature}>{feature}</li>)}
                </ul>
              </section>}

              {product.useCases.length > 0 && <section aria-labelledby="use-cases">
                <h2 id="use-cases">Where it fits</h2>
                <ul className="check-list">
                  {product.useCases.map((useCase) => <li key={useCase}>{useCase}</li>)}
                </ul>
              </section>}

              {product.includes.length > 0 && <section aria-labelledby="package-contents">
                <h2 id="package-contents">What is included</h2>
                <ul className="check-list">
                  {product.includes.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </section>}

              {product.limitations.length > 0 && <section aria-labelledby="limitations">
                <h2 id="limitations">Limitations to know</h2>
                <ul className="check-list limitations">
                  {product.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
                </ul>
              </section>}

              {product.faqs.length > 0 && <section aria-labelledby="product-faqs">
                <h2 id="product-faqs">Questions about this sample</h2>
                {product.faqs.map((faq) => (
                  <div className="faq-item" key={faq.question}>
                    <h3>{faq.question}</h3>
                    <p>{faq.answer}</p>
                  </div>
                ))}
              </section>}
            </div>

            <aside>
              <section aria-labelledby="specifications">
                <h2 id="specifications">Specifications</h2>
                <table className="spec-table">
                  <tbody>
                    {product.specs.map((spec) => (
                      <tr key={spec.label}>
                        <th scope="row">{spec.label}</th>
                        <td>{spec.value}</td>
                      </tr>
                    ))}
                    {!product.dobaListing && <tr>
                      <th scope="row">Demo SKU</th>
                      <td>{product.variants.map((variant) => variant.sku).join(", ")}</td>
                    </tr>}
                  </tbody>
                </table>
              </section>
              {preview || product.dobaListing ? null : <p className="fact-note" style={{ marginTop: 22 }}>
                <strong>Data status: synthetic demo.</strong><br />
                These values have not been verified against a manufacturer, supplier or physical sample.
                The production content engine requires a fact ID, source, verification time and approval before publication.
              </p>}
            </aside>
          </div>}
        </div>
      </div>

      <section className="related-section">
        <div className="container">
          <SectionHeading eyebrow="Keep exploring" title="Related sample products" href="/search" linkLabel="All products" />
          <ProductGrid products={related} />
        </div>
      </section>
    </>
  );
}
