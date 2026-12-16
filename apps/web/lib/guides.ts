import { dataset } from "@/lib/catalog";

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type BuyingGuide = {
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  readingTime: string;
  productSlugs: string[];
  sections: GuideSection[];
};

export const guides: BuyingGuide[] = [
  {
    slug: "choosing-cutting-boards",
    eyebrow: "Kitchen guide",
    title: "Choose a cutting board by prep style, not hype",
    description: "Compare size, material, care and package contents before choosing a board for everyday cooking.",
    readingTime: "4 min read",
    productSlugs: ["bamboo-cutting-board-set", "stainless-mixing-bowl-set"],
    sections: [
      {
        heading: "Start with what you actually prepare",
        paragraphs: [
          "A board that suits occasional fruit and bread may be different from one used for daily vegetables or raw protein. Begin by estimating the counter space you can clear and the size of the ingredients you usually cut.",
          "A larger board can be useful for batch prep, but it also needs more sink and drying space. A smaller board may be easier to handle and store while still covering routine tasks.",
        ],
        bullets: ["Measure your available counter and storage space.", "Consider whether one board or separate boards better fit your routine.", "Check whether the listed dimensions refer to the full board or only the cutting surface."],
      },
      {
        heading: "Compare materials without assuming one is best",
        paragraphs: [
          "Bamboo and wood can be gentle on knife edges, while plastic may be easier to place in a dishwasher depending on the manufacturer's care instructions. These are general considerations, not universal rules: construction, finish and care instructions matter.",
          "Do not rely on vague claims such as “premium” or “antibacterial”. Look for the actual material, care method and any verified food-contact documentation when evaluating a real product.",
        ],
      },
      {
        heading: "Read package contents and limitations",
        paragraphs: [
          "A “set” may include different sizes, but it may also exclude a stand or care accessories. Confirm the exact number of boards and whether the listing includes everything shown in lifestyle images.",
          "Care limits are especially important. If a board is not dishwasher safe and you prefer machine washing, it is not the right fit regardless of its score or appearance.",
        ],
        bullets: ["Exact board count and dimensions", "Dishwasher and soaking instructions", "Juice grooves, handles and non-slip features", "Warranty or food-contact documentation when available"],
      },
      {
        heading: "How the demo product pages help",
        paragraphs: [
          "The sample cutting-board page separates package contents, dimensions, use cases and limitations. Those values are synthetic and not verified, but the structure shows the questions a real product page should answer before purchase.",
          "This guide is general editorial guidance. It is not a hands-on review, comparative test or recommendation of one material over another for every kitchen.",
        ],
      },
    ],
  },
  {
    slug: "cable-management-basics",
    eyebrow: "Desk guide",
    title: "A calmer desk starts with a cable map",
    description: "Plan routes, measure your setup and check mounting surfaces before buying a cable-management kit.",
    readingTime: "5 min read",
    productSlugs: ["desk-cable-management-kit", "adjustable-led-desk-lamp"],
    sections: [
      {
        heading: "Map the devices and routes first",
        paragraphs: [
          "Before buying clips or sleeves, identify which cables cross the visible part of your desk and where they can be routed out of the way. A monitor, laptop charger, lamp and peripherals may each need different slack and separation.",
          "Leave enough length for device movement, height adjustment and occasional unplugging. Tight routes can pull connectors or make the desk harder to reconfigure.",
        ],
        bullets: ["Count the cables you want to route.", "Measure the distance from each device to the power source.", "Note where cables need slack for hinges, arms or frequent removal."],
      },
      {
        heading: "Match the mounting method to the surface",
        paragraphs: [
          "Adhesive clips can be convenient on smooth, clean surfaces, but removal may damage delicate finishes. Screw mounts may be more secure for permanent installations but are not suitable for every desk or rental situation.",
          "Check the manufacturer's surface recommendations and test adhesives in a hidden area when appropriate. Do not assume a clip is suitable for every material or load.",
        ],
      },
      {
        heading: "Check what is not in the box",
        paragraphs: [
          "Cable-management kits often show chargers, power strips and monitors in lifestyle images. Those items may not be included. Read the package count and individual contents rather than relying on the main image.",
          "Also check sleeve diameter and clip dimensions against your actual connectors. A bundle of thick power cables may not fit a sleeve designed for thin peripheral cords.",
        ],
      },
      {
        heading: "Separate organization from electrical safety",
        paragraphs: [
          "Cable routing does not make a damaged cord safe, and it should not cover heat-generating power adapters or block ventilation. Inspect cables and use properly rated power accessories.",
          "The demo kit illustrates package contents and limitations only. It is not a verified fit for any particular desk or electrical setup.",
        ],
      },
    ],
  },
  {
    slug: "packing-cube-sizing",
    eyebrow: "Travel guide",
    title: "Packing cubes: sizes, counts and realistic limits",
    description: "Build a set around your trip and suitcase, without confusing organization with compression or waterproofing.",
    readingTime: "4 min read",
    productSlugs: ["packing-cube-set", "car-trunk-organizer"],
    sections: [
      {
        heading: "Choose the count around your packing categories",
        paragraphs: [
          "Packing cubes are most useful when they correspond to categories you actually use, such as tops, bottoms, underwear or workout clothing. A six-piece set may offer flexibility, but not every trip needs every cube.",
          "Larger cubes can hold bulkier clothing, while slim or accessory cubes help separate small items. Compare listed dimensions with your suitcase rather than assuming all “large” cubes have the same capacity.",
        ],
        bullets: ["Lay out the clothing and accessories you plan to pack.", "Group items by category and trip frequency.", "Check cube dimensions against your suitcase interior.", "Leave room for toiletries and items you may need during travel."],
      },
      {
        heading: "Organization is not compression",
        paragraphs: [
          "Standard packing cubes separate and contain clothing; they do not automatically reduce its volume. Compression cubes use an additional zipper or mechanism, but even those have limits depending on fabric and packing technique.",
          "The sample set explicitly has no compression mechanism. That distinction should be visible in a real listing instead of using space-saving claims that shoppers may interpret as compression.",
        ],
      },
      {
        heading: "Understand mesh, water resistance and care",
        paragraphs: [
          "Mesh panels can improve visibility and airflow but do not make a cube waterproof. If you need to separate damp toiletries or wet clothing, look for a specifically designed and verified water-resistant compartment.",
          "Check the care instructions and avoid assuming machine washability. For many travel organizers, wiping or hand washing may be the recommended approach.",
        ],
      },
      {
        heading: "A simple trial before the trip",
        paragraphs: [
          "Pack the cubes at home and place them in your suitcase before leaving. This reveals unused pieces, tight fits or items that are difficult to reach. It is a practical fit check, not a product durability test.",
          "No hands-on testing was performed for this demo guide. The advice is general and the sample dimensions remain unverified.",
        ],
      },
    ],
  },
];

export function getGuide(slug: string): BuyingGuide | undefined {
  return guides.find((guide) => guide.slug === slug);
}

export const guidePublishedAt = dataset.updatedAt;
