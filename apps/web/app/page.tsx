import Image from "next/image";
import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import { IntentSearch } from "@/components/intent-search";
import { ProductGrid } from "@/components/product-grid";
import { SectionHeading } from "@/components/section-heading";
import { dobaPreviewCategory, getCategory, getProduct, getRootCategories, products } from "@/lib/catalog";
import { getPublishedDoba } from "@/lib/published-doba";
import { absoluteUrl, robotsMetadata } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { robots: robotsMetadata(true), alternates: { canonical: absoluteUrl("/") } };
const outdoorPickSlugs = ["doba-d01027r32w6", "doba-d01027ew3n8", "doba-d01027hcl47", "doba-d01027heqsy"];
const everydayCategories = ["kitchen-dining", "home-living", "office-accessories", "travel-gear", "pet-supplies", "lighting"];

const guides = [
  {
    slug: "choosing-cutting-boards",
    category: "Kitchen",
    title: "How to choose a cutting board",
    description: "Find a size and material that fit how you cook, clean and store it.",
  },
  {
    slug: "cable-management-basics",
    category: "Workspace",
    title: "Plan a tidier desk setup",
    description: "Measure cable routes and check surfaces before choosing a kit.",
  },
  {
    slug: "packing-cube-sizing",
    category: "Travel",
    title: "Find the right packing cube sizes",
    description: "Work out which sizes fit your suitcase and what you need to pack.",
  },
];

export default async function HomePage() {
  const outdoorCategory = getCategory(dobaPreviewCategory);
  const categories = [outdoorCategory, ...getRootCategories().slice(0, 5)].filter((category) => category !== undefined);
  const outdoorPicks = outdoorPickSlugs.map(getProduct).filter((product) => product !== undefined);
  const everydayGroups = await Promise.all(everydayCategories.map(async (category) => ({
    category,
    ...(await getPublishedDoba({ category, limit: 4 })),
  })));
  const categoryPicks = everydayGroups
    .map(({ category, products: items }) => items.find((item) => item.category === category))
    .filter((item) => item !== undefined);
  const eligible = [...categoryPicks, ...everydayGroups.flatMap((group) => group.products)];
  const syncedPicks = [...new Map(eligible.map((item) => [item.slug, item])).values()].slice(0, 4);
  const everydayPicks = syncedPicks.length ? syncedPicks : products.filter((product) => !product.dobaPreview).slice(0, 4);
  const outdoorPath = `/categories/${dobaPreviewCategory}`;

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">Camping &amp; hiking</span>
            <h1>Gear up for <em>the outdoors.</em></h1>
            <p className="hero-lead">
              From camp chairs to packable blankets, find gear for your next trip.
              Check dimensions, what’s included, and how it fits your plans.
            </p>
            <div className="hero-actions">
              <Link href={outdoorPath} className="button button-primary">
                Explore camping gear <ArrowIcon size={18} />
              </Link>
              <Link href="/search?mode=ai" className="text-link">Try AI Search <ArrowIcon size={16} /></Link>
            </div>
          </div>
          <div className="hero-visual">
            <Image
              src="/images/lakeside-camp.webp"
              alt=""
              fill
              preload
              unoptimized
            />
          </div>
        </div>
      </section>

      <section className="container home-ai-search" id="ai-search" aria-labelledby="home-ai-heading">
        <h2 id="home-ai-heading">AI Search</h2>
        <IntentSearch compact />
      </section>

      <nav className="category-ribbon container" aria-labelledby="shop-categories">
        <h2 id="shop-categories">Shop by category</h2>
        <div className="category-ribbon-inner">
          {categories.map((category) => (
            <Link key={category.slug} href={`/categories/${category.slug}`}>
              {category.name} <ArrowIcon size={15} />
            </Link>
          ))}
        </div>
      </nav>

      <section className="section home-collection">
        <div className="container">
          <SectionHeading
            title="Camping & outdoor picks"
            description="Supplier previews listed as shipping from the United States."
            href={outdoorPath}
            linkLabel="View camping & hiking"
          />
          <ProductGrid products={outdoorPicks} />
        </div>
      </section>

      <section className="section section-tinted">
        <div className="container">
          <SectionHeading
            title="Everyday essentials"
            description={syncedPicks.length ? "Browse current catalog previews for home, work, and travel." : "Sample products for home, work, and travel."}
            href="/search"
            linkLabel="View all products"
          />
          <ProductGrid products={everydayPicks} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading title="Buying guides" href="/guides" linkLabel="All guides" />
          <div className="guide-grid">
            {guides.map((guide) => (
              <Link key={guide.slug} href={`/guides/${guide.slug}`} className="guide-card">
                <span className="eyebrow">{guide.category}</span>
                <h3>{guide.title}</h3>
                <p>{guide.description}</p>
                <span className="guide-card-link">Read guide <ArrowIcon size={16} /></span>
              </Link>
            ))}
          </div>
          <div className="home-compare">
            <div>
              <h2>Compare products side by side</h2>
              <p>Check sizes, materials, and what’s included before you choose.</p>
            </div>
            <Link href="/compare?products=bamboo-cutting-board-set,stainless-mixing-bowl-set" className="button button-secondary">
              Compare samples <ArrowIcon size={17} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
