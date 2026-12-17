import Link from "next/link";
import { ProductArt } from "@/components/product-art";
import { ProductGrid } from "@/components/product-grid";
import { SectionHeading } from "@/components/section-heading";
import { ArrowIcon, CheckIcon } from "@/components/icons";
import { formatPrice, getCategoryProductCount, getProduct, getRootCategories, products } from "@/lib/catalog";

const guides = [
  {
    slug: "choosing-cutting-boards",
    eyebrow: "Kitchen guide",
    title: "Choose a cutting board by prep style, not hype",
    description: "Compare size, material, care and storage before choosing a board for daily cooking.",
  },
  {
    slug: "cable-management-basics",
    eyebrow: "Desk guide",
    title: "A calmer desk starts with a cable map",
    description: "Plan routes, measure your setup and avoid adhesive surprises before buying a kit.",
  },
  {
    slug: "packing-cube-sizing",
    eyebrow: "Travel guide",
    title: "Packing cubes: sizes, counts and realistic limits",
    description: "Build a set around your trip and suitcase, without confusing organization with compression.",
  },
];

export default function HomePage() {
  const heroProduct = getProduct("bamboo-cutting-board-set") ?? products[0];
  const categories = getRootCategories().slice(0, 5);
  const featured = products.slice(0, 8);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">Everyday essentials · Clearer product details</span>
            <h1>Buy with the <em>fine print</em> in plain sight.</h1>
            <p className="hero-lead">
              Explore practical home, pet, garden and travel goods through clear specifications,
              package contents, use cases and limitations. No inflated claims or fictional reviews.
            </p>
            <form action="/search" method="get" className="hero-search" role="search">
              <label className="sr-only" htmlFor="hero-q">Search the catalog</label>
              <input id="hero-q" name="q" type="search" placeholder="Try “cutting board”, “cable” or “packing”" />
              <button type="submit" className="button button-primary">Search</button>
            </form>
            <p className="hero-search-note">Search synthetic samples and Doba camping previews.</p>
            <div className="hero-actions">
              <Link href="/search" className="button button-secondary">Browse all samples <ArrowIcon size={17} /></Link>
              <Link href="/categories/camping-hiking" className="text-link">Camping &amp; Hiking</Link>
              <Link href="/guides" className="text-link">Read buying guides</Link>
            </div>
          </div>

          <div className="hero-visual" aria-label="Illustrated sample products">
            <div className="hero-collage" />
            <div className="hero-card-main">
              <ProductArt art={heroProduct.art} alt={heroProduct.imageAlt} />
              <div className="hero-card-caption">
                <strong>{heroProduct.name}</strong>
                <span>{formatPrice(heroProduct.price)} · sample</span>
              </div>
            </div>
            <div className="hero-mini">
              <span className="hero-mini-check"><CheckIcon size={15} /></span>
              Specs, contents & limitations
            </div>
            <div className="hero-note">
              <span>Detail-first listing</span>
              <strong>Know what is included before you compare.</strong>
              <p>Every demo page separates facts from unknowns.</p>
            </div>
          </div>
        </div>
      </section>

      <nav className="category-ribbon" aria-label="Shop categories">
        <div className="container category-ribbon-inner">
          {categories.map((category) => (
            <Link key={category.slug} href={`/categories/${category.slug}`}>
              {category.name} <span>{getCategoryProductCount(category.slug)} samples</span>
            </Link>
          ))}
        </div>
      </nav>

      <section className="section">
        <div className="container">
          <SectionHeading
            eyebrow="The demo collection"
            title="Everyday objects, explained."
            description="A small synthetic catalog created to demonstrate how real products can be presented with useful, crawlable detail."
            href="/search"
            linkLabel="View all products"
          />
          <ProductGrid products={featured} />
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <SectionHeading eyebrow="Why this structure" title="Less guesswork, more useful context." />
          <div className="pillar-grid">
            <article className="pillar">
              <div className="pillar-number">01 / Facts</div>
              <h3>Specifications with a source state.</h3>
              <p>Dimensions, materials and package contents are shown as demo values in this preview. The production model records their source, verification time and approval status.</p>
            </article>
            <article className="pillar">
              <div className="pillar-number">02 / Fit</div>
              <h3>Use cases and limitations together.</h3>
              <p>A good product page should explain who an item is for, what it works with and where it is not appropriate—not just list benefits.</p>
            </article>
            <article className="pillar">
              <div className="pillar-number">03 / Discovery</div>
              <h3>Written for people and search agents.</h3>
              <p>Server-rendered HTML, semantic headings, canonical URLs, structured data and honest FAQs help search systems understand the page without hidden keyword blocks.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading
            eyebrow="Buying guidance"
            title="Guides that help you decide."
            description="General buying considerations rather than fake hands-on tests or manufactured rankings."
            href="/guides"
            linkLabel="All guides"
          />
          <div className="guide-grid">
            {guides.map((guide) => (
              <Link key={guide.slug} href={`/guides/${guide.slug}`} className="guide-card">
                <span className="eyebrow">{guide.eyebrow}</span>
                <h3>{guide.title}</h3>
                <p>{guide.description}</p>
                <span className="guide-card-link">Read the guide →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-cta">
        <div className="container home-cta-inner">
          <div>
            <span className="eyebrow">Compare with context</span>
            <h2>Side-by-side details, not just prices.</h2>
            <p>Compare package contents, materials, dimensions and limitations across sample products. In the production system, matching and procurement checks add another layer of verification.</p>
          </div>
          <div className="home-cta-action">
            <Link href="/compare?products=bamboo-cutting-board-set,stainless-mixing-bowl-set" className="button button-primary">Try product comparison <ArrowIcon size={17} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
