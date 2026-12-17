import { createPrivateKey, sign } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const detailEndpoint = "https://openapi.doba.com/api/goods/doba/spu/detail";

export async function queryDobaPhotos(itemNumbers, { appKey, privateKey, request = fetch, now = Date.now } = {}) {
  if (itemNumbers.length < 1 || itemNumbers.length > 20 ||
      itemNumbers.some((itemNumber) => !/^D[0-9A-Z]+$/.test(itemNumber))) {
    throw new Error("Provide 1 to 20 Doba Item Nos.");
  }
  if (!appKey?.trim() || !privateKey?.trim()) {
    throw new Error("Set DOBA_APP_KEY and either DOBA_PRIVATE_KEY or DOBA_PRIVATE_KEY_BASE64 in the server environment.");
  }

  let key;
  try {
    const value = privateKey.trim().replaceAll("\\n", "\n");
    const decoded = Buffer.from(value, value.startsWith("-----BEGIN") ? "utf8" : "base64");
    key = decoded.toString("ascii", 0, 10) === "-----BEGIN"
      ? createPrivateKey(decoded)
      : createPrivateKey({ key: decoded, format: "der", type: "pkcs8" });
    if (key.asymmetricKeyType !== "rsa") throw new Error();
  } catch {
    throw new Error("The Doba private key must contain valid RSA key material.");
  }

  const timestamp = String(now());
  const signType = "rsa2";
  const message = `appKey=${appKey.trim()}&signType=${signType}&timestamp=${timestamp}`;
  const url = new URL(detailEndpoint);
  url.searchParams.set("itemNo", [...new Set(itemNumbers)].join(","));
  let response;
  try {
    response = await request(url, {
      method: "GET",
      headers: {
        appKey: appKey.trim(),
        signType,
        timestamp,
        sign: sign("RSA-SHA256", Buffer.from(message), key).toString("base64"),
      },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Doba did not return a response. Check service connectivity and try again.");
  }
  if (!response.ok) {
    throw new Error(`Doba detail query returned HTTP ${response.status}.`);
  }

  const body = await response.json().catch(() => null);
  const payload = body?.businessData;
  if (body?.responseCode?.trim?.() !== "000000" ||
      payload?.businessStatus?.trim?.() !== "000000" ||
      !Array.isArray(payload?.data)) {
    throw new Error("Doba rejected the detail query or returned an unexpected response.");
  }

  const variants = payload.data.flatMap((product) => Array.isArray(product?.children) ? product.children : []);
  return [...new Set(itemNumbers)].map((itemNumber) => {
    const matches = variants.filter((variant) => Array.isArray(variant?.stocks) &&
      variant.stocks.some((stock) => stock?.itemNo === itemNumber && stock?.regionId === "US"));
    if (matches.length !== 1) {
      return { itemNumber, status: matches.length ? "ambiguous_match" : "no_us_match", photoUrls: [] };
    }
    const rawUrls = matches[0].skuPicList;
    const urls = Array.isArray(rawUrls) ? rawUrls : [];
    const photoUrls = [...new Set(urls.filter((value) => {
      const photo = typeof value === "string" ? URL.parse(value) : null;
      return photo?.origin === "https://image.doba.com" && !photo.username && !photo.password && !photo.search;
    }))];
    return {
      itemNumber,
      status: photoUrls.length ? "pending_image_review" : "no_supported_photo",
      photoUrls,
    };
  });
}

async function main() {
  const input = process.argv.slice(2);
  const buildGallery = input.length === 1 && input[0] === "--render-gallery";
  if (buildGallery && (process.env.RENDER !== "true" ||
      process.env.RENDER_GIT_REPO_SLUG !== "doho1vip-svg/aiwebsite" ||
      process.env.RENDER_GIT_BRANCH !== "main")) return;

  const catalogFile = new URL("../data/demo/doba-camping-preview.json", import.meta.url);
  const catalog = JSON.parse(await readFile(catalogFile, "utf8"));
  const allowed = catalog.filter((item) => item.shipFrom === "US").map((item) => item.itemNumber);
  const ids = buildGallery || (input[0] === "--all" && input.length === 1) ? allowed : input;
  if (ids.length === 0 || ids.some((itemNumber) => !allowed.includes(itemNumber))) {
    throw new Error("Pass a Doba Item No. from the US camping preview, or pass --all.");
  }
  let photos;
  try {
    photos = await queryDobaPhotos(ids, {
      appKey: process.env.DOBA_APP_KEY,
      privateKey: process.env.DOBA_PRIVATE_KEY?.trim() || process.env.DOBA_PRIVATE_KEY_BASE64,
    });
  } catch (error) {
    if (!buildGallery) throw error;
    process.stderr.write(`[Doba gallery] ${error.message}\n`);
    return;
  }
  if (buildGallery) {
    const byItem = new Map(photos.map((result) => [result.itemNumber, result]));
    for (const item of catalog) {
      const photo = item.approvedPhoto;
      const result = byItem.get(item.itemNumber);
      if (photo && result?.photoUrls.includes(photo.src)) {
        const morePhotos = result.photoUrls.filter((src) => src !== photo.src);
        if (morePhotos.length > 0) photo.gallery = morePhotos;
      }
      process.stdout.write(`[Doba gallery] ${item.itemNumber} ${photo?.gallery?.length ?? 0} additional photos\n`);
    }
    const output = new URL(`./doba-gallery-${process.pid}.tmp`, catalogFile);
    await writeFile(output, `${JSON.stringify(catalog, null, 2)}\n`, { flag: "wx" });
    await rename(output, catalogFile);
    return;
  }
  process.stdout.write(`${JSON.stringify(photos, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
