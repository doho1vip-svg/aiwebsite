import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd, articleSchema, breadcrumbSchema } from "@/lib/json-ld";
import { getProduct } from "@/lib/catalog";
import { getGuide, guidePublishedAt, guides } from "@/lib/guides";
import { pageMetadata } from "@/lib/site";

type GuidePageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: GuidePageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return { title: "Guide not found" };
  return pageMetadata({ title: guide.title, description: guide.description, path: `/guides/${guide.slug}` });
}

export default async function GuidePage({ params }: GuidePageProps) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  const products = guide.productSlugs.map((item) => getProduct(item)).filter((item) => item !== undefined);
  const path = `/guides/${guide.slug}`;

  return (
    <>
      <JsonLd data={[
        articleSchema({ title: guide.title, description: guide.description, path, publishedAt: guidePublishedAt }),
        breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Guides", path: "/guides" }, { name: guide.title, path }]),
      ]} />
      <article>
        <header className="guide-hero">
          <div className="container">
            <Breadcrumbs items={[{ name: "Buying guides", path: "/guides" }, { name: guide.title }]} />
            <span className="eyebrow">{guide.eyebrow}</span>
            <h1>{guide.title}</h1>
            <p>{guide.description}</p>
            <div className="guide-meta">{guide.readingTime} · General guidance, not a hands-on product test · Demo publication {guidePublishedAt.slice(0, 10)}</div>
          </div>
        </header>
        <div className="container guide-body">
          <div className="prose">
            {guide.sections.map((section) => (
              <section key={section.heading}>
                <h2>{section.heading}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {section.bullets ? <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul> : null}
              </section>
            ))}
          </div>

          {products.length ? (
            <section style={{ marginTop: 48 }}>
              <h2>Related demo products</h2>
              <p className="fact-note">These are synthetic examples used to illustrate the guide. They are not tested recommendations.</p>
              <div className="guide-product-links">
                {products.map((product) => (
                  <Link key={product.id} href={`/products/${product.slug}`} className="guide-product-link">
                    <strong>{product.name}</strong>
                    <span>{product.shortDescription} →</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </article>
    </>
  );
}
