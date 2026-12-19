import { createPublicKey, verify } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import publicationKey from "@/lib/catalog-sync-public-key.json";
import { acceptRelayRequest, claimIntentJob, finishIntentJob } from "@/lib/intent-model-queue";

export const runtime = "nodejs";

const key = createPublicKey({ key: publicationKey, format: "jwk" });
const headers = { "Cache-Control": "no-store" };
const identity = { issuedAt: z.number().int(), nonce: z.uuid() };
const message = z.discriminatedUnion("action", [
  z.object({ ...identity, action: z.literal("claim") }).strict(),
  z.object({ ...identity, action: z.literal("complete"), id: z.uuid(), prediction: z.unknown() }).strict(),
]);

export async function POST(request: Request) {
  const signature = request.headers.get("X-Pennywoot-Signature") ?? "";
  if (!/^[A-Za-z0-9_-]{86}$/.test(signature)) return new Response(null, { status: 401, headers });
  const size = Number(request.headers.get("Content-Length"));
  if (!Number.isInteger(size) || size < 1 || size > 8192) return new Response(null, { status: 413, headers });

  let body: unknown;
  try {
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length !== size || !verify(null, bytes, key, Buffer.from(signature, "base64url"))) {
      return new Response(null, { status: 401, headers });
    }
    body = JSON.parse(bytes.toString("utf8"));
  } catch {
    return new Response(null, { status: 400, headers });
  }
  const parsed = message.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 422, headers });
  const data = parsed.data;
  if (!acceptRelayRequest(data.issuedAt, data.nonce)) return new Response(null, { status: 409, headers });

  if (data.action === "claim") {
    const job = await claimIntentJob(request.signal);
    return job ? NextResponse.json(job, { headers }) : new Response(null, { status: 204, headers });
  }
  return new Response(null, { status: finishIntentJob(data.id, data.prediction) ? 204 : 404, headers });
}
