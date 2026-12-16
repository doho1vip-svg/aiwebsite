import Link from "next/link";

export default function NotFound() {
  return (
    <div className="not-found">
      <div>
        <span className="eyebrow">404 · Not found</span>
        <h1>Nothing on this shelf.</h1>
        <p>The page or sample product may have moved, or it may not exist in this demo catalog.</p>
        <Link href="/search" className="button button-primary">Browse all products</Link>
      </div>
    </div>
  );
}
