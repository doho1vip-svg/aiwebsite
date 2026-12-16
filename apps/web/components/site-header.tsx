"use client";

import Link from "next/link";
import { categories } from "@/lib/catalog";
import { useCart } from "@/components/cart-provider";
import { CartIcon, SearchIcon } from "@/components/icons";

const primaryLinks = [
  { href: "/search", label: "All products" },
  { href: "/categories/home-living", label: "Home" },
  { href: "/categories/pet-supplies", label: "Pets" },
  { href: "/categories/garden-outdoor", label: "Garden" },
  { href: "/guides", label: "Buying guides" },
  { href: "/compare", label: "Compare" },
];

export function SiteHeader() {
  const { count, openCart, hydrated } = useCart();

  return (
    <header className="site-header">
      <div className="container header-main">
        <Link href="/" className="brand" aria-label="Northline Market home">
          <span className="brand-mark" aria-hidden="true">N</span>
          <span className="brand-name">NORTHLINE<span>MARKET</span></span>
        </Link>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {primaryLinks.map((link) => (
            <Link key={link.href} href={link.href}>{link.label}</Link>
          ))}
        </nav>

        <div className="header-actions">
          <form action="/search" method="get" className="header-search" role="search">
            <label className="sr-only" htmlFor="header-q">Search products</label>
            <input id="header-q" name="q" type="search" placeholder="Search details" autoComplete="off" />
            <button type="submit" aria-label="Search"><SearchIcon /></button>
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
            {categories.filter((category) => !category.parent).map((category) => (
              <Link key={category.slug} href={`/categories/${category.slug}`}>{category.name}</Link>
            ))}
          </div>
        </details>
        <form action="/search" method="get" className="mobile-search" role="search">
          <label className="sr-only" htmlFor="mobile-q">Search products</label>
          <input id="mobile-q" name="q" type="search" placeholder="Search the demo catalog" />
          <button type="submit" aria-label="Search"><SearchIcon size={18} /></button>
        </form>
      </div>
    </header>
  );
}
