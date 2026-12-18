import { createPublicKey, verify } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { NextResponse } from "next/server";
import publicationKey from "@/lib/catalog-sync-public-key.json";
import { acceptCatalogFeed, feedSchema } from "@/lib/published-doba-feed";

export const runtime = "nodejs";

const key = createPublicKey({ key: publicationKey, format: "jwk" });
const maxCompressedBytes = 4 * 1024 * 1024;
const maxUncompressedBytes = 16 * 1024 * 1024;
const headers = { "Cache-Control": "no-store" };

function failure(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers });
}

export async function POST(request: Request) {
  const signature = request.headers.get("X-Pennywoot-Signature") ?? "";
  if (!/^[A-Za-z0-9_-]{86}$/.test(signature)) return failure(401, "invalid_signature");
  const reader = request.body?.getReader();
  if (!reader) return failure(400, "empty_catalog");

  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxCompressedBytes) {
        await reader.cancel();
        return failure(413, "catalog_too_large");
      }
      chunks.push(value);
    }

    const compressed = Buffer.concat(chunks, bytes);
    if (!verify(null, compressed, key, Buffer.from(signature, "base64url"))) return failure(401, "invalid_signature");
    const raw = gunzipSync(compressed, { maxOutputLength: maxUncompressedBytes });
    const parsed = feedSchema.safeParse(JSON.parse(raw.toString("utf8")));
    if (!parsed.success) return failure(422, "invalid_catalog");
    if (!acceptCatalogFeed(parsed.data, Math.floor(Date.now() / 1000))) return failure(409, "catalog_not_current");
    return NextResponse.json({ received: parsed.data.products.length }, { headers });
  } catch {
    return failure(400, "invalid_payload");
  }
}
