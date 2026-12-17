import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { test } from "node:test";
import { queryDobaPhotos } from "./query-doba-photos.mjs";

const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const credentials = {
  appKey: "mock-app-key",
  privateKey: keys.privateKey.export({ type: "pkcs8", format: "pem" }),
  now: () => 1_800_000_000_000,
};
const chair = "D01027R32W6";
const blanket = "D01027EW3N8";
const photo = "https://image.doba.com/mock/test-chair.jpg";

function mockResponse(children) {
  return Response.json({
    responseCode: " 000000",
    businessData: { businessStatus: "000000", data: [{ children }] },
  });
}

test("signs the documented read-only request and matches the exact US SKU", async () => {
  const result = await queryDobaPhotos([chair, blanket, chair], {
    ...credentials,
    request: async (url, options) => {
      assert.equal(url.origin, "https://openapi.doba.com");
      assert.equal(url.pathname, "/api/goods/doba/spu/detail");
      assert.equal(url.searchParams.get("itemNo"), `${chair},${blanket}`);
      assert.equal(options.method, "GET");
      assert.equal(options.redirect, "error");
      assert.deepEqual(
        { ...options.headers, sign: undefined },
        { appKey: "mock-app-key", signType: "rsa2", timestamp: "1800000000000", sign: undefined },
      );
      assert.equal(verify(
        "RSA-SHA256",
        Buffer.from("appKey=mock-app-key&signType=rsa2&timestamp=1800000000000"),
        keys.publicKey,
        Buffer.from(options.headers.sign, "base64"),
      ), true);
      return mockResponse([
        { stocks: [{ itemNo: chair, regionId: "CN" }], skuPicList: ["https://image.doba.com/mock/other.jpg"] },
        {
          stocks: [{ itemNo: chair, regionId: "US" }],
          skuPicList: [photo, photo, "https://image.doba.com.evil.test/chair.jpg", `${photo}?token=example`],
        },
      ]);
    },
  });
  assert.deepEqual(result, [
    { itemNumber: chair, status: "pending_image_review", photoUrls: [photo] },
    { itemNumber: blanket, status: "no_us_match", photoUrls: [] },
  ]);
});

test("does not return photos when matching variants are ambiguous", async () => {
  const variant = { stocks: [{ itemNo: chair, regionId: "US" }], skuPicList: [photo] };
  const result = await queryDobaPhotos([chair], {
    ...credentials,
    request: async () => mockResponse([variant, variant]),
  });
  assert.deepEqual(result, [{ itemNumber: chair, status: "ambiguous_match", photoUrls: [] }]);
});

test("accepts Base64 of DER and PEM private keys", async () => {
  for (const privateKey of [
    keys.privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"),
    Buffer.from(credentials.privateKey).toString("base64"),
  ]) {
    const result = await queryDobaPhotos([chair], {
      ...credentials,
      privateKey,
      request: async () => mockResponse([]),
    });
    assert.equal(result[0].status, "no_us_match");
  }
});

test("does not echo a rejected supplier response", async () => {
  await assert.rejects(queryDobaPhotos([chair], {
    ...credentials,
    request: async () => new Response("private response detail", { status: 429 }),
  }), { message: "Doba detail query returned HTTP 429." });
});

test("fails before making a request when credentials are absent", async () => {
  await assert.rejects(queryDobaPhotos([chair], {
    request: async () => assert.fail("unexpected network request"),
  }), /DOBA_APP_KEY and either DOBA_PRIVATE_KEY or DOBA_PRIVATE_KEY_BASE64/);
});
