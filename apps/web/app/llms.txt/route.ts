import { dataset, products } from "@/lib/catalog";
import { guides } from "@/lib/guides";
import { absoluteUrl, siteConfig } from "@/lib/site";

export function GET() {
  const productLines = products
    .filter((product) => !product.dobaPreview)
    .map((product) => `- [${product.name}](${absoluteUrl(`/products/${product.slug}`)}): ${product.shortDescription}`)
    .join("\n");
  const guideLines = guides
    .map((guide) => `- [${guide.title}](${absoluteUrl(`/guides/${guide.slug}`)}): ${guide.description}`)
    .join("\n");

  const body = `# ${siteConfig.name}\n\n> ${siteConfig.description}\n\nDataset: ${dataset.id} (${dataset.kind}). ${dataset.notice}\n\nThis is a development preview. Prices, specifications and availability are not real commercial offers. Pages currently use noindex and must not be cited as evidence of real products.\n\n## Key pages\n\n- [All products](${absoluteUrl("/search")})\n- [Buying guides](${absoluteUrl("/guides")})\n- [Compare products](${absoluteUrl("/compare")})\n- [About this preview](${absoluteUrl("/about")})\n\n## Sample products\n\n${productLines}\n\n## Guides\n\n${guideLines}\n\n## Contact and policies\n\nNo real support contact, shipping promise or returns process is operational in this demo.\n`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
