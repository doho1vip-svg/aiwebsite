import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { intentLookupTerms, intentQuerySchema, matchShoppingIntent, type IntentRanker } from "@/lib/intent-search";
import { getPublishedDoba } from "@/lib/published-doba";
import { rankWithRelay } from "@/lib/intent-model-queue";
import qwenRequest from "@/lib/qwen-intent-request.json";

export const runtime = "nodejs";

const maxBodyBytes = 4096;
const noStore = { "Cache-Control": "no-store" };
const { instructions, ...qwenParameters } = qwenRequest;
let modelBusy = false;

const rankWithLocalQwen: IntentRanker = async (query, candidates) => {
  if (modelBusy || process.env.NORTHLINE_ADMIN_LOCAL !== "1" || process.env.RENDER === "true") return null;
  modelBusy = true;
  try {
    const key = (await readFile(resolve(process.cwd(), "../../storage/qwen-local/loopback-api.key"), "ascii")).trim();
    if (!key) return null;
    const response = await fetch("http://127.0.0.1:18081/v1/chat/completions", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        ...qwenParameters,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify({ need: query, candidates }) },
        ],
      }),
    });
    if (!response.ok) return null;
    const body = await response.json();
    const choice = body.choices?.[0];
    if (choice?.finish_reason !== "stop" || typeof choice.message?.content !== "string") return null;
    return JSON.parse(choice.message.content);
  } catch {
    return null;
  } finally {
    modelBusy = false;
  }
};

export async function POST(request: NextRequest) {
  if (request.headers.get("Sec-Fetch-Site") === "cross-site") {
    return NextResponse.json({ error: "Send the request from the storefront." }, { status: 403, headers: noStore });
  }
  if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "The request must be JSON." }, { status: 415, headers: noStore });
  }
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let size = 0;
  let body: unknown;
  try {
    if (reader) {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > maxBodyBytes) {
          await reader.cancel();
          return NextResponse.json({ error: "The request is too long." }, { status: 413, headers: noStore });
        }
        raw += decoder.decode(chunk.value, { stream: true });
      }
      raw += decoder.decode();
    }
    body = JSON.parse(raw);
  } catch {
    // Treat invalid or interrupted input as a bad request.
  }
  const parsed = intentQuerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Describe what you need in 2–300 characters." }, { status: 400, headers: noStore });
  }
  const terms = intentLookupTerms(parsed.data.query);
  const published = terms ? await getPublishedDoba({ q: terms, match: "any", limit: 32 }) : null;
  const ranker = process.env.RENDER === "true" || process.env.PENNYWOOT_INTENT_RELAY === "1" ? rankWithRelay : rankWithLocalQwen;
  return NextResponse.json(await matchShoppingIntent(parsed.data.query, ranker, published?.products), { headers: noStore });
}
