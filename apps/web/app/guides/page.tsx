import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { guides } from "@/lib/guides";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Buying guides",
  description: "Practical, general buying guidance for everyday products, with no fictional hands-on tests or rankings.",
  path: "/guides",
});

export default function GuidesPage() {
  return (
    <div className="container">
      <Breadcrumbs items={[{ name: "Buying guides" }]} />
      <header className="page-hero">
        <span className="eyebrow">Buying guidance</span>
        <h1>Decisions start with the right questions.</h1>
        <p>General guides about fit, materials, package contents, care and limitations. They do not claim hands-on testing or rank products as “best”.</p>
      </header>
      <section className="section-tight" style={{ paddingTop: 10, paddingBottom: 80 }}>
        <div className="guide-grid">
          {guides.map((guide) => (
            <Link key={guide.slug} href={`/guides/${guide.slug}`} className="guide-card">
              <span className="eyebrow">{guide.eyebrow} · {guide.readingTime}</span>
              <h3>{guide.title}</h3>
              <p>{guide.description}</p>
              <span className="guide-card-link">Read the guide →</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
