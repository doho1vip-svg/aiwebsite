import Decimal from "decimal.js";
import { z } from "zod";
import { getAllProducts, getCategory, type Product } from "./catalog";

export const intentQueryLimit = 300;
const candidateLimit = 20;
const resultLimit = 6;

export const intentQuerySchema = z.object({
  query: z.string().trim().min(2).max(intentQueryLimit),
}).strict();

export type IntentMatch = {
  slug: string;
  name: string;
  art: string;
  photo?: string;
  price: string;
  priceLabel: string;
  evidence: string;
};

export type IntentResults = {
  matches: IntentMatch[];
  engine: "qwen" | "catalog";
  maxPrice: string | null;
};

type Candidate = { product: Product; facts: string[]; score: number; evidence: string };
export type IntentCandidate = { id: number; name: string; facts: string[] };
export type IntentRanker = (query: string, candidates: IntentCandidate[]) => Promise<unknown>;

const predictionSchema = z.object({
  target: z.array(z.string().trim().min(2).max(50)).max(4),
  matches: z.array(z.object({
    id: z.number().int().positive(),
    fact: z.number().int().nonnegative(),
  }).strict()).max(resultLimit),
}).strict();

const stopWords = new Set("about a am an and any are as at be best buy buying by can could dollars find for get good have help i in is it like look looking make me my need of on or our please products recommend should some something suitable that the them these this to under up use used want way we what which with without would you your usd cheaper below budget than gear equipment items options room work easy".split(" "));

const aliases = [
  ["camping", "campsite", "camp", "outdoors", "露营", "野营"],
  ["chair", "chairs", "seat", "seating", "坐", "椅子"],
  ["packable", "portable", "folding", "foldable", "folds", "携带", "折叠", "收纳"],
  ["two-person", "two people", "two adults", "couples", "双人", "两个人"],
  ["blanket", "blankets", "throw", "毯子"],
  ["hammock", "hammocks", "吊床"],
  ["luggage", "suitcase", "travel bag", "行李箱"],
  ["cable", "cables", "cords", "wires", "电线", "理线"],
  ["pet", "pets", "dog", "dogs", "猫", "狗", "宠物"],
  ["cutting board", "chopping board", "菜板", "砧板"],
  ["desk", "workspace", "书桌", "桌面"],
  ["shade", "canopy", "sun protection", "遮阳"],
  ["coasters", "coaster", "drink rings", "water rings", "杯垫"],
  ["mug", "mugs", "coffee cup", "tea cup", "咖啡杯", "马克杯", "水杯", "杯子"],
  ["dinnerware", "plates", "plate", "餐具", "盘子", "餐盘"],
  ["flashlight", "flashlights", "torch", "手电筒"],
  ["wallet", "wallets", "card holder", "钱包", "卡包"],
] as const;

const priceAmount = String.raw`(\d+(?:,\d{3})*(?:\.\d{1,2})?)(?!\d|[.,]\d)`;
const limitPhrase = String.raw`\b(?:under|below|up to|at most|max(?:imum)?(?: budget)?(?: of)?|budget(?: is| of)?)\s*`;
const budgetPatterns = [
  new RegExp(String.raw`${limitPhrase}\$\s*${priceAmount}`, "i"),
  new RegExp(String.raw`${limitPhrase}${priceAmount}\s*(?:usd|dollars?)\b`, "i"),
  new RegExp(String.raw`\$\s*${priceAmount}\s+(?:or less|and under)\b`, "i"),
  new RegExp(String.raw`(?:预算|不超过|最多)\s*(?:在|[:：])?\s*(?:US\$|\$)?\s*${priceAmount}`),
  new RegExp(String.raw`${priceAmount}\s*(?:美元|美金)\s*(?:以下|以内)`),
];

function tokens(text: string): Set<string> {
  const terms = new Set((text.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []).filter((term) => !stopWords.has(term)));
  for (const [index, group] of aliases.entries()) {
    if (group.some((term) => /^[a-z]/.test(term)
      ? new RegExp(`\\b${term}\\b`, "i").test(text)
      : text.includes(term))) terms.add(`concept-${index}`);
  }
  return terms;
}

function productTerms(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? [];
  return new Set(words.filter((word) => !stopWords.has(word))
    .map((word) => {
      if (word === "camping") return "camp";
      return word.length > 3 && /[^su]s$/.test(word) ? word.slice(0, -1) : word;
    }));
}

function getMaxPrice(query: string): Decimal | null {
  const normalized = query.normalize("NFKC");
  let maxPrice: Decimal | null = null;
  for (const pattern of budgetPatterns) {
    const match = normalized.match(pattern);
    if (!match) continue;
    const price = new Decimal(match[1].replaceAll(",", ""));
    if (maxPrice === null || price.lt(maxPrice)) maxPrice = price;
  }
  return maxPrice;
}

function publicFacts(product: Product): string[] {
  return [
    product.name,
    product.shortDescription,
    ...product.useCases,
    ...product.features,
    ...product.specs
      .filter(({ label }) => !/supplier|item number/i.test(label))
      .map(({ label, value }) => `${label} — ${value}`),
    ...product.includes.map((item) => `Includes ${item}`),
  ].filter(Boolean).slice(0, 9);
}

function overlap(need: Set<string>, text: string): number {
  const available = tokens(text);
  let hits = 0;
  for (const term of need) {
    if (available.has(term)) hits += 1;
  }
  return hits;
}

export function intentLookupTerms(query: string): string {
  const terms = [...tokens(query)];
  const concepts = terms.filter((term) => term.startsWith("concept-"))
    .map((term) => aliases[Number(term.slice(8))][0]);
  const words = terms.filter((term) => !term.startsWith("concept-"));
  return [...new Set([...concepts, ...words])].slice(0, 10).join(" ");
}

function shortlist(query: string, budget: Decimal | null, additional: Product[]): Candidate[] {
  const need = tokens(query);
  return [...additional, ...getAllProducts()]
    .filter((product) => budget === null || new Decimal(product.price).lte(budget))
    .map((product) => {
      const facts = publicFacts(product);
      const nameScore = overlap(need, product.name);
      const category = getCategory(product.category)?.name ?? "";
      const factScores = facts.map((fact) => overlap(need, fact));
      const bestFactScore = Math.max(0, ...factScores);
      const score = 3 * nameScore + overlap(need, facts.join(" ")) + overlap(need, category) * .5;
      return { product, facts, score, evidence: facts[factScores.indexOf(bestFactScore)] ?? product.shortDescription };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, candidateLimit);
}

function publicMatch({ product }: Candidate, evidence: string): IntentMatch {
  return {
    slug: product.slug,
    name: product.name,
    art: product.art,
    photo: product.dobaListing?.photos[0] ?? product.dobaPreview?.approvedPhoto?.src,
    price: product.price,
    priceLabel: product.dobaListing ? "Catalog preview price" : product.dobaPreview ? "Test checkout price" : "Illustrative price",
    evidence,
  };
}

function supportsProductType(candidate: Candidate, target: string[]): boolean {
  const terms = productTerms([candidate.product.name, ...candidate.facts].join(" "));
  return target.some((phrase) => {
    const required = productTerms(phrase);
    return required.size > 0 && [...required].every((word) => terms.has(word));
  });
}

export async function matchShoppingIntent(query: string, rank?: IntentRanker, additional: Product[] = []): Promise<IntentResults> {
  const budget = getMaxPrice(query);
  const maxPrice = budget?.toFixed(2) ?? null;
  const candidates = shortlist(query, budget, additional);

  if (rank && candidates.length) {
    const modelInput = candidates.map(({ product, facts }, index) => ({
      id: index + 1,
      name: product.name,
      facts: facts.slice(0, 3).map((fact) => fact.slice(0, 155)),
    }));
    const prediction = predictionSchema.safeParse(await rank(query, modelInput));
    if (prediction.success) {
      const { matches, target } = prediction.data;
      const ids = new Set(matches.map(({ id }) => id));
      if (ids.size === matches.length && matches.every(({ id, fact }) => modelInput[id - 1]?.facts[fact])) {
        return {
          matches: matches.filter(({ id }) => supportsProductType(candidates[id - 1], target))
            .map(({ id, fact }) => publicMatch(candidates[id - 1], candidates[id - 1].facts[fact])),
          engine: "qwen",
          maxPrice,
        };
      }
    }
  }

  const bestScore = candidates[0]?.score ?? 0;
  return {
    matches: candidates.filter(({ score }) => score >= Math.max(2, bestScore * .45)).slice(0, resultLimit)
      .map((candidate) => publicMatch(candidate, candidate.evidence)),
    engine: "catalog",
    maxPrice,
  };
}
