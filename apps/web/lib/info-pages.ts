import { siteName } from "@/lib/brand";

export type InfoPageSection = {
  heading?: string;
  paragraphs: string[];
  bullets?: string[];
};

export type InfoPage = {
  slug: string;
  title: string;
  description: string;
  notice?: string;
  sections: InfoPageSection[];
};

export const infoPages: InfoPage[] = [
  {
    slug: "about",
    title: "About this development preview",
    description: "What this site is, what is synthetic, and what must be completed before a real store launch.",
    notice: "This is a software and content-design preview, not an operating retail store.",
    sections: [
      {
        heading: "Purpose",
        paragraphs: [
          "This site demonstrates an AI-search-ready commerce experience: server-rendered product content, clear facts and limitations, semantic structure, buying guides, comparison, canonical metadata, structured data and a mock checkout.",
          `The provisional ${siteName} brand and all product illustrations were created for the demo. No company, storefront or retail operation is being represented as established.`,
        ],
      },
      {
        heading: "Catalog and checkout",
        paragraphs: [
          "The catalog includes synthetic samples and a Camping & Hiking preview based on public Doba listings. Doba previews show the listed shipping origin. All checkout prices and store SKUs are for testing.",
          "The cart stores line selections in your browser. Mock checkout validates a fictitious US address form and returns a demonstration order number. It does not charge a payment method, reserve stock or send an order to a supplier.",
        ],
      },
      {
        heading: "Before production",
        paragraphs: [
          "A real launch requires authorized product data and images, verified facts, compliant business and legal information, a supported payment provider, tax and shipping setup, return procedures, customer support, durable order storage and production security testing.",
          "No search ranking, AI citation, indexing volume, conversion rate or revenue is guaranteed by the technical structure demonstrated here.",
        ],
      },
    ],
  },
  {
    slug: "contact",
    title: "Contact",
    description: "Contact channels for this demonstration and the information required before customer support can open.",
    notice: "No customer support inbox or contact form is connected in this preview.",
    sections: [
      {
        heading: "For project feedback",
        paragraphs: [
          "Use the development channel provided by the project owner. Do not send real payment details, government identifiers or sensitive customer information through this demo.",
        ],
      },
      {
        heading: "Before accepting customer inquiries",
        paragraphs: [
          "The production site needs a monitored support email or ticketing system, published response-time expectations, order-lookup verification and a clear escalation path for payments, shipping, returns and safety issues.",
          "A support form should include rate limiting, spam protection, input validation, attachment scanning and audit controls. Those capabilities are not enabled in this preview.",
        ],
      },
    ],
  },
  {
    slug: "shipping",
    title: "Shipping policy template",
    description: "Shipping information is not finalized and no real orders are shipped from this demo.",
    notice: "The delivery windows on product pages are illustrative examples, not promises.",
    sections: [
      {
        heading: "Current demo behavior",
        paragraphs: [
          "No shipping labels, carrier quotes, tracking numbers or fulfillment workflows are connected. Completing mock checkout does not create a shipment or send a delivery confirmation.",
        ],
      },
      {
        heading: "Required before launch",
        paragraphs: [
          "A production shipping policy must state eligible destinations, processing times, carrier services, order cutoffs, tracking procedures, split shipments, lost or damaged package handling and any restrictions for oversized, battery or regulated items.",
          "Customer promises must be based on verified warehouse handling time, carrier service and destination. Supplier lead times and API failures must not be treated as confirmed stock or delivery.",
        ],
      },
    ],
  },
  {
    slug: "returns",
    title: "Returns & refunds template",
    description: "Return and refund terms are not operational in this demonstration.",
    notice: "No returns, refunds or replacements can be requested through this preview.",
    sections: [
      {
        heading: "Current demo behavior",
        paragraphs: [
          "The return-request and refund workflows are design requirements only. No payment is captured, so no refund can be issued and no return label can be generated.",
        ],
      },
      {
        heading: "Required before launch",
        paragraphs: [
          "The final policy must define the return window, eligible and excluded items, condition requirements, who pays return shipping, refund timing, partial refunds, damaged or incorrect items, cancellations and supplier-refund reconciliation.",
          "Refund amounts must be calculated from actual payments, discounts, taxes, shipping and prior adjustments. Duplicate webhooks or repeated approval actions must never create duplicate refunds.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy notice for the demo",
    description: "How this development preview handles browser storage and form information.",
    sections: [
      {
        heading: "Information entered in the demo",
        paragraphs: [
          "Cart contents are stored in your browser's local storage so the cart persists between visits. You can clear them by removing items or clearing site data.",
          "The mock checkout asks for a fictitious name, email and US address. Do not enter real personal information. The demo API validates the form and keeps only an idempotency-key hash and a non-sensitive mock response in temporary server memory; it does not persist the submitted email or address in a database.",
          "The in-memory mock order record is cleared when the development server restarts. It is not an order account or a customer record.",
        ],
      },
      {
        heading: "Analytics and third parties",
        paragraphs: [
          "This preview does not include advertising trackers, external analytics scripts or AI model calls. If product images, fonts, error monitoring, search analytics or other third-party services are added later, the privacy notice must identify them and describe their data use.",
        ],
      },
      {
        heading: "Production requirements",
        paragraphs: [
          "A real store needs a privacy notice reflecting actual data collection, cookies, analytics, payment processing, fraud prevention, support tools, service providers, retention and customer rights. Sensitive address and order data must be access-controlled and audited.",
        ],
      },
    ],
  },
  {
    slug: "terms",
    title: "Demo terms of use",
    description: "This preview is for evaluation only and is not a contract to sell goods.",
    notice: "No sale, offer, payment, shipment or supplier purchase is created by this site.",
    sections: [
      {
        heading: "Acceptable use",
        paragraphs: [
          "You may browse the demo and submit fictitious checkout details for testing. Do not attempt to disrupt the service, access non-public systems, submit malicious content or use the preview to collect real customer information.",
        ],
      },
      {
        heading: "No commercial offer",
        paragraphs: [
          "All prices and product information are illustrative. They are not offers to sell products and may be changed or removed without notice. No order is accepted until a real production checkout and order confirmation process is enabled under finalized terms.",
        ],
      },
      {
        heading: "Content and availability",
        paragraphs: [
          "The demo content is provided for design and software evaluation without warranties of accuracy, completeness, merchantability or fitness for a particular purpose. General buying guides are not professional, safety, medical or legal advice.",
        ],
      },
    ],
  },
  {
    slug: "faq",
    title: "Frequently asked questions",
    description: "Answers about the catalog, prices, checkout, indexing and planned production capabilities.",
    sections: [
      {
        heading: "Are these real products and prices?",
        paragraphs: ["Doba previews refer to public supplier listings. The catalog also includes synthetic samples. All checkout prices are for testing."],
      },
      {
        heading: "Can I buy something?",
        paragraphs: ["You can test the cart and mock checkout with fictitious information. No payment is taken, no stock is reserved and no order is sent to a supplier or warehouse."],
      },
      {
        heading: "Why are there no customer reviews or ratings?",
        paragraphs: ["The project requires reviews from verified sources. This preview has no verified customer reviews."],
      },
      {
        heading: "Will these pages appear in Google or ChatGPT?",
        paragraphs: ["The demo deliberately sends noindex instructions and its sitemap is empty. A production release requires real compliant products, an explicit indexing switch, canonical URLs, structured data, feeds and search-platform authorization. Ranking, indexing and AI citations cannot be guaranteed."],
      },
      {
        heading: "What is included in the AI-search design?",
        paragraphs: ["The implementation includes server-rendered product content, semantic headings, FAQ and breadcrumb structured data, canonical metadata, XML sitemap and robots generation, internal guides and comparison pages. Future phases add verified fact workflows, experiments, Search Console data, Feed consistency and AI-visibility testing."],
      },
      {
        heading: "What remains before a real launch?",
        paragraphs: ["The largest requirements are authorized product data and image rights, supplier and payment integrations, durable order storage, tax and shipping policies, support and returns, security testing, capacity testing and explicit approval for production deployment."],
      },
    ],
  },
];

export function getInfoPage(slug: string): InfoPage | undefined {
  return infoPages.find((page) => page.slug === slug);
}
