import { readFileSync } from "node:fs";
import { sign } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const key = readFileSync(new URL("../storage/pennywoot-catalog-sync.key", import.meta.url));
const source = fileURLToPath(new URL("../storage/admin.sqlite3", import.meta.url));
const destination = process.argv.includes("--local") ? "http://127.0.0.1:3012" : "https://pennywoot.com";
const runOnce = process.argv.includes("--once");

// Only the frozen public listing and the stock expiry leave the local store.
function snapshot(now) {
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    const rows = db.prepare(`SELECT a.item_no, a.category, a.title, a.description, a.price, a.photos, a.specifications,
                                    p.inventory_checked_at FROM admin_doba_publications a
                             JOIN admin_products p ON p.item_no=a.item_no
                             WHERE p.source='doba_api' AND p.ship_from='US' AND p.publication_paused=0
                               AND p.inventory_error IS NULL AND p.inventory_quantity>0
                               AND p.inventory_checked_at>? AND p.inventory_checked_at<=?
                             ORDER BY a.published_at DESC, a.item_no LIMIT 10000`).all(now - 300, now);
    return {
      issuedAt: now,
      products: rows.map((row) => ({
        slug: `doba-${row.item_no.toLowerCase()}`,
        category: row.category,
        name: row.title,
        description: row.description,
        price: row.price,
        photos: JSON.parse(row.photos),
        specifications: JSON.parse(row.specifications),
        expiresAt: row.inventory_checked_at + 300,
      })),
    };
  } finally {
    db.close();
  }
}

async function publish() {
  const feed = snapshot(Math.floor(Date.now() / 1000));
  const body = gzipSync(JSON.stringify(feed));
  const response = await fetch(`${destination}/api/v1/storefront/catalog-sync`, {
    method: "POST", body, redirect: "error", signal: AbortSignal.timeout(16_000),
    headers: { "Content-Type": "application/octet-stream", "X-Pennywoot-Signature": sign(null, body, key).toString("base64url") },
  });
  if (!response.ok) throw new Error(`Catalog receiver returned HTTP ${response.status}`);
  const result = await response.json();
  if (result.received !== feed.products.length) throw new Error("Catalog acknowledgment count did not match");
  console.log(`${new Date().toISOString()} Published ${result.received} public listings.`);
}

do {
  try {
    await publish();
  } catch (error) {
    console.error(`${new Date().toISOString()} ${error.message}`);
    if (runOnce) process.exitCode = 1;
  }
  if (!runOnce) await new Promise((resolve) => setTimeout(resolve, 60_000));
} while (!runOnce);
