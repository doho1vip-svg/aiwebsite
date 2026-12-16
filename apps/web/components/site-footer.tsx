import Link from "next/link";
import { dataset, getRootCategories } from "@/lib/catalog";

const infoLinks = [
  { href: "/about", label: "About this preview" },
  { href: "/contact", label: "Contact" },
  { href: "/shipping", label: "Shipping" },
  { href: "/returns", label: "Returns" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/faq", label: "FAQ" },
];

export function SiteFooter() {
  const rootCategories = getRootCategories();
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link href="/" className="brand brand-footer">
            <span className="brand-mark" aria-hidden="true">N</span>
            <span className="brand-name">NORTHLINE<span>MARKET</span></span>
          </Link>
          <p>Everyday goods presented with clearer facts, useful context and fewer surprises.</p>
          <span className="footer-dataset">Dataset: {dataset.id} · Synthetic demo</span>
        </div>
        <div>
          <h2>Shop</h2>
          <ul>
            <li><Link href="/search">All products</Link></li>
            {rootCategories.slice(0, 6).map((category) => (
              <li key={category.slug}><Link href={`/categories/${category.slug}`}>{category.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Learn</h2>
          <ul>
            <li><Link href="/guides">Buying guides</Link></li>
            <li><Link href="/compare">Compare products</Link></li>
            <li><Link href="/faq">Product FAQ</Link></li>
          </ul>
        </div>
        <div>
          <h2>Site policies</h2>
          <ul>
            {infoLinks.map((link) => <li key={link.href}><Link href={link.href}>{link.label}</Link></li>)}
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">
        <p>© 2026 Northline Market — provisional demo brand. No real orders, payments or shipments.</p>
        <p>Built for accessible HTML, structured data and AI-search readiness. No ranking or indexing is guaranteed.</p>
      </div>
    </footer>
  );
}
