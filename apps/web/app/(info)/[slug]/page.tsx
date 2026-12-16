import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd, breadcrumbSchema } from "@/lib/json-ld";
import { infoPages, getInfoPage } from "@/lib/info-pages";
import { pageMetadata } from "@/lib/site";

type InfoPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return infoPages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: InfoPageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = getInfoPage(slug);
  if (!page) return { title: "Page not found" };
  return pageMetadata({ title: page.title, description: page.description, path: `/${page.slug}` });
}

export default async function InfoPage({ params }: InfoPageProps) {
  const { slug } = await params;
  const page = getInfoPage(slug);
  if (!page) notFound();

  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Home", path: "/" }, { name: page.title, path: `/${page.slug}` }])} />
      <div className="container info-page">
        <Breadcrumbs items={[{ name: page.title }]} />
        <header className="info-header">
          <h1>{page.title}</h1>
          <p>{page.description}</p>
        </header>
        {page.notice ? <div className="notice-box">{page.notice}</div> : null}
        <div className="prose">
          {page.sections.map((section) => (
            <section className="info-card" key={section.heading ?? "intro"}>
              {section.heading ? <h2>{section.heading}</h2> : null}
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.bullets ? <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul> : null}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
