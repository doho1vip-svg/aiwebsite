import Link from "next/link";
import type { Category } from "@/lib/catalog";

const sorts = [
  { value: "featured", label: "Catalog order" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name A–Z" },
] as const;

export function SortLinks({
  basePath,
  query,
  category,
  current,
}: {
  basePath: string;
  query?: string;
  category?: string;
  current: string;
}) {
  const hrefFor = (sort: string) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (category) params.set("category", category);
    if (sort !== "featured") params.set("sort", sort);
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="catalog-filters" aria-label="Sort products">
      {sorts.map((sort) => (
        <Link
          key={sort.value}
          href={hrefFor(sort.value)}
          className={current === sort.value ? "filter-chip active" : "filter-chip"}
          aria-current={current === sort.value ? "page" : undefined}
        >
          {sort.label}
        </Link>
      ))}
    </div>
  );
}

export function SubcategoryLinks({ category }: { category: Category }) {
  return null;
}
