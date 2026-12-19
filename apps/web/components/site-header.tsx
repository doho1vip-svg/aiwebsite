"use client";

import Link from "next/link";
import { dobaPreviewCategory, getRootCategories } from "@/lib/catalog";
import { useCart } from "@/components/cart-provider";
import { CartIcon, SearchIcon } from "@/components/icons";
import { SiteBrand } from "@/components/site-brand";

const primaryLinks = [
  { href: "/search", label: "All products" },
  { href: `/categories/${dobaPreviewCategory}`, label: "Camping" },
  { href: "/categories/home-living", label: "Home & living" },
  { href: "/categories/pet-supplies", label: "Pets" },
  { href: "/guides", label: "Buying guides" },
  { href: "/compare", label: "Compare" },
];

export function SiteHeader() {
  const { count, openCart, hydrated } = useCart();

  return (
    <header className="site-header">
      <div className="container header-main">
        <SiteBrand />

        <nav className="desktop-nav" aria-label="Primary navigation">
          {primaryLinks.map((link) => (
            <Link key={link.href} href={link.href}>{link.label}</Link>
          ))}
        </nav>

        <div className="header-actions">
          <form action="/search" method="get" className="header-search" role="search">
            <label className="sr-only" htmlFor="header-q">Search products</label>
            <input id="header-q" name="q" type="search" placeholder="Search products" autoComplete="off" />
            <button type="submit" aria-label="Search"><SearchIcon /></button>
            <Link className="header-ai-search" href="/search?mode=ai" aria-label="Open AI Search">AI</Link>
          </form>
          <button type="button" className="cart-button" onClick={openCart} aria-label={`Open cart, ${hydrated ? count : 0} items`}>
            <CartIcon />
            <span className="cart-count">{hydrated ? count : 0}</span>
          </button>
        </div>
      </div>

      <div className="container mobile-nav-row">
        <details className="mobile-menu">
          <summary>Browse categories</summary>
          <div className="mobile-menu-panel">
            {primaryLinks.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
            {getRootCategories().filter((category) => !primaryLinks.some((link) =>
              link.href === `/categories/${category.slug}`
            )).map((category) => (
              <Link key={category.slug} href={`/categories/${category.slug}`}>{category.name}</Link>
            ))}
          </div>
        </details>
        <form action="/search" method="get" className="mobile-search" role="search">
          <label className="sr-only" htmlFor="mobile-q">Search products</label>
          <input id="mobile-q" name="q" type="search" placeholder="Search products" />
          <button type="submit" aria-label="Search"><SearchIcon size={18} /></button>
          <Link className="header-ai-search" href="/search?mode=ai" aria-label="Open AI Search">AI</Link>
        </form>
      </div>
    </header>
  );
}
