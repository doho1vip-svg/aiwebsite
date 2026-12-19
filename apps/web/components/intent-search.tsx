"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowIcon } from "@/components/icons";
import { ProductVisual } from "@/components/product-visual";
import type { IntentResults } from "@/lib/intent-search";

const examples = [
  { label: "Camping for two", need: "I need something to sit on with my partner while camping that folds up for the car." },
  { label: "Organize a carry-on", need: "Help me keep clothes organized in a carry-on suitcase." },
  { label: "Tidy my desk", need: "I want to keep charging cords from falling behind my desk." },
];

export function IntentSearch({ compact = false }: { compact?: boolean }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IntentResults | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || query.trim().length < 2) return;
    setError(false);
    setResults(null);
    setBusy(true);
    try {
      const response = await fetch("/api/v1/storefront/search/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
        signal: AbortSignal.timeout(16_000),
      });
      if (!response.ok) throw new Error("Search request failed");
      setResults(await response.json());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className={compact ? "intent-search-form compact" : "intent-search-form"} onSubmit={submit} role="search" aria-label="Search by need">
        <label htmlFor="shopping-need">What are you looking for?</label>
        <textarea
          id="shopping-need"
          rows={compact ? 1 : 3}
          minLength={2}
          maxLength={300}
          readOnly={busy}
          required
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="e.g. I need a foldable seat for two people for a weekend camping trip."
        />
        <div className="intent-form-actions">
          {!compact && <div className="intent-examples" aria-label="Example searches" role="group">
            {examples.map(({ label, need }) => (
              <button key={label} className="filter-chip" type="button" disabled={busy} onClick={() => setQuery(need)}>
                {label}
              </button>
            ))}
          </div>}
          <button type="submit" className="button button-primary" disabled={busy || query.trim().length < 2}>
            Find matches <ArrowIcon size={16} />
          </button>
        </div>
      </form>

      <div role="status" className="intent-status">
        {busy && <p>Finding products that fit your needs…</p>}
        {error && <p>Search is temporarily unavailable. Try again or <Link href="/search">use keyword search</Link>.</p>}
        {results && (
          <p>
            {results.engine === "qwen" ? "AI matches" : "Catalog matches"} · {results.matches.length} {results.matches.length === 1 ? "result" : "results"}
            {results.maxPrice !== null && ` · Maximum listed price $${results.maxPrice}`}
          </p>
        )}
      </div>
      {results && (
        <section className="intent-results" aria-label="Matching products">
          {results.engine === "catalog" && results.matches.length > 0 &&
            <p className="intent-results-note">These results use catalog details without AI ranking.</p>}
          {results.matches.length ? <div className="product-grid">
            {results.matches.map((product) => (
              <article className="product-card" key={product.slug}>
                <Link href={`/products/${product.slug}`} className="product-card-art" aria-label={`View ${product.name}`}>
                  <ProductVisual art={product.art} alt="" photo={product.photo ? { src: product.photo, alt: product.name } : undefined} />
                </Link>
                <div className="product-card-body">
                  <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3>
                  <p className="intent-evidence">{product.evidence}</p>
                  <div className="product-card-price"><strong>{`$${product.price}`}</strong><span>{product.priceLabel}</span></div>
                  <Link href={`/products/${product.slug}`} className="product-card-link">
                    View specifications <ArrowIcon size={16} />
                  </Link>
                </div>
              </article>
            ))}
          </div> : (
            <div className="empty-state">
              <h2>No matching products</h2>
              <p>Try describing the main use, or leave out a preference to see more options.</p>
            </div>
          )}
        </section>
      )}
    </>
  );
}
