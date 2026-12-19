import { randomUUID, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import config from "../apps/web/lib/qwen-intent-request.json" with { type: "json" };

const signingKey = readFileSync(new URL("../storage/pennywoot-catalog-sync.key", import.meta.url));
const modelKey = readFileSync(new URL("../storage/qwen-local/loopback-api.key", import.meta.url), "ascii").trim();
const origin = process.argv.includes("--local") ? "http://127.0.0.1:3012" : "https://pennywoot.com";
const { instructions, ...parameters } = config;

function relay(message, timeout) {
  const bytes = Buffer.from(JSON.stringify({ ...message, issuedAt: Date.now(), nonce: randomUUID() }));
  return fetch(`${origin}/api/v1/storefront/search/relay`, {
    method: "POST",
    body: bytes,
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
    headers: {
      "Content-Type": "application/json",
      "X-Pennywoot-Signature": sign(null, bytes, signingKey).toString("base64url"),
    },
  });
}

async function rank({ query, candidates }) {
  try {
    const response = await fetch("http://127.0.0.1:18081/v1/chat/completions", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(7500),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${modelKey}` },
      body: JSON.stringify({
        ...parameters,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify({ need: query, candidates }) },
        ],
      }),
    });
    if (!response.ok) return null;
    const body = await response.json();
    const choice = body.choices?.[0];
    return choice?.finish_reason === "stop" && typeof choice.message?.content === "string"
      ? JSON.parse(choice.message.content) : null;
  } catch {
    return null;
  }
}

let connected = false;
for (;;) {
  try {
    const response = await relay({ action: "claim" }, 24_000);
    if (!response.ok) throw new Error(`Relay returned HTTP ${response.status}`);
    if (!connected) {
      console.log("pennywoot AI search relay connected.");
      connected = true;
    }
    if (response.status === 204) {
      await delay(800);
      continue;
    }
    const job = await response.json();
    const prediction = await rank(job);
    const delivered = await relay({ action: "complete", id: job.id, prediction }, 5000);
    if (!delivered.ok && delivered.status !== 404) {
      throw new Error(`Relay completion returned HTTP ${delivered.status}`);
    }
  } catch (error) {
    console.error(error.message);
    connected = false;
    await delay(5000);
  }
}
