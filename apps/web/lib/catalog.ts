import Decimal from "decimal.js";
import { z } from "zod";
import rawCatalog from "../../../data/demo/catalog.json";
import dobaPreviewItems from "../../../data/demo/doba-camping-preview.json";

export type DatasetInfo = {
  id: string;
  kind: "synthetic_demo" | "production_real";
  version: number;
  currency: "USD";
  updatedAt: string;
  notice: string;
};

export type Category = {
  slug: string;
  parent?: string;
  name: string;
  description: string;
  art: string;
  sortOrder: number;
};

export type ProductSpec = { label: string; value: string };
export type ProductFaq = { question: string; answer: string };
export type ProductVariant = {
  sku: string;
  label: string;
  attributes: Record<string, string>;
};

const dobaPhotoSchema = z.object({
  src: z.string(),
  rightsSource: z.enum(["doba_api", "doba_export", "supplier_permission"]),
  gallery: z.array(z.url({ protocol: /^https$/ })).optional(),
}).optional();

type DobaPreviewItem = Omit<(typeof dobaPreviewItems)[number], "approvedPhoto"> & {
  approvedPhoto?: z.infer<typeof dobaPhotoSchema>;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  art: string;
  price: string;
  shortDescription: string;
  summary: string;
  features: string[];
  specs: ProductSpec[];
  includes: string[];
  useCases: string[];
  limitations: string[];
  faqs: ProductFaq[];
  variants: ProductVariant[];
  imageAlt: string;
  demoShippingDays: string;
  dobaPreview?: DobaPreviewItem;
  dobaListing?: { sellerName: string; photos: string[] };
};

type CatalogFile = {
  dataset: DatasetInfo;
  categories: Category[];
  products: Product[];
};

const catalog = rawCatalog as CatalogFile;

export const dataset = catalog.dataset;
export const dobaPreviewCategory = "camping-hiking";
const dobaProducts = dobaPreviewItems
  .filter((item) => item.shipFrom === "US")
  .map((item): Product => ({
    id: `doba-preview-${item.itemNumber}`,
    slug: `doba-${item.itemNumber.toLowerCase()}`,
    name: item.name,
    category: dobaPreviewCategory,
    art: "supplier-preview",
    price: "10.00",
    shortDescription: "Doba lists this item as shipping from the United States.",
    summary: "This supplier preview is available for test checkout. Confirm price, stock and delivery eligibility before sale.",
    features: [],
    specs: [
      { label: "Supplier on Doba", value: item.supplier },
      { label: "Doba item number", value: item.itemNumber },
      { label: "Listed ship-from country", value: "United States" },
    ],
    includes: [],
    useCases: [],
    limitations: ["Live inventory, wholesale cost and destination-specific shipping are pending verification."],
    faqs: [],
    variants: [{ sku: `DEMO-DOBA-${item.itemNumber}`, label: "Test selection", attributes: {} }],
    imageAlt: "Placeholder for supplier product photography",
    demoShippingDays: item.deliveryDays ?? "Unavailable",
    dobaPreview: {
      ...item,
      approvedPhoto: dobaPhotoSchema.parse("approvedPhoto" in item ? item.approvedPhoto : undefined),
    },
  }));

export const categories: Category[] = [
  ...catalog.categories,
  {
    slug: dobaPreviewCategory,
    parent: "garden-outdoor",
    name: "Camping & Hiking",
    description: "Browse Doba candidates listed as shipping from the United States and try mock checkout.",
    art: "supplier-preview",
    sortOrder: 1,
  },
];
export const products = [...catalog.products, ...dobaProducts];

export function formatPrice(amount: string | number, currency = dataset.currency): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(new Decimal(amount).toNumber());
}

export function getAllProducts(): Product[] {
  return products;
}

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function getProductBySku(sku: string): { product: Product; variant: ProductVariant } | undefined {
  for (const product of products) {
    const variant = product.variants.find((item) => item.sku === sku);
    if (variant) return { product, variant };
  }
  return undefined;
}

export function getCategory(slug: string): Category | undefined {
  return categories.find((category) => category.slug === slug);
}

export function getChildCategories(parentSlug: string): Category[] {
  return categories
    .filter((category) => category.parent === parentSlug)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getCategoryPath(category: Category): Category[] {
  const path: Category[] = [category];
  let current = category;
  while (current.parent) {
    const parent = getCategory(current.parent);
    if (!parent) break;
    path.unshift(parent);
    current = parent;
  }
  return path;
}

export function getCategoryProducts(categorySlug: string): Product[] {
  const category = getCategory(categorySlug);
  if (!category) return [];
  const descendantSlugs = new Set<string>([categorySlug]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const candidate of categories) {
      if (candidate.parent && descendantSlugs.has(candidate.parent) && !descendantSlugs.has(candidate.slug)) {
        descendantSlugs.add(candidate.slug);
        changed = true;
      }
    }
  }
  return products.filter((product) => descendantSlugs.has(product.category));
}

export function getRootCategories(): Category[] {
  return categories
    .filter((category) => !category.parent)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getCategoryProductCount(categorySlug: string): number {
  return getCategoryProducts(categorySlug).length;
}

export type SearchOptions = {
  query?: string;
  category?: string;
  sort?: "featured" | "price-asc" | "price-desc" | "name";
};

export function searchProducts(options: SearchOptions = {}): Product[] {
  const query = options.query?.trim().toLowerCase() ?? "";
  const terms = query.split(/\s+/).filter(Boolean);
  let result = options.category ? getCategoryProducts(options.category) : [...products];

  if (terms.length > 0) {
    result = result.filter((product) => {
      const categoryName = getCategory(product.category)?.name ?? "";
      const haystack = [
        product.name,
        product.shortDescription,
        product.summary,
        categoryName,
        ...product.features,
        ...product.useCases,
        ...product.specs.flatMap((spec) => [spec.label, spec.value]),
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }

  switch (options.sort) {
    case "price-asc":
      result.sort((a, b) => new Decimal(a.price).comparedTo(new Decimal(b.price)));
      break;
    case "price-desc":
      result.sort((a, b) => new Decimal(b.price).comparedTo(new Decimal(a.price)));
      break;
    case "name":
      result.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      result.sort((a, b) => a.id.localeCompare(b.id));
  }

  return result;
}

export function getRelatedProducts(product: Product, limit = 3): Product[] {
  const sameCategory = products.filter(
    (candidate) => candidate.id !== product.id && candidate.category === product.category,
  );
  const others = products.filter(
    (candidate) => candidate.id !== product.id && candidate.category !== product.category,
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export function getProductPath(product: Product): string {
  return `/products/${product.slug}`;
}

export function getCategoryPathUrl(category: Category): string {
  return `/categories/${category.slug}`;
}

export function isDemoData(): boolean {
  return dataset.kind === "synthetic_demo";
}
