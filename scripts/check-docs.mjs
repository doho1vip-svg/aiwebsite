import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const phaseZeroDir = path.join(root, "docs", "phase0");
const phaseZeroFiles = (await readdir(phaseZeroDir))
  .filter((name) => name.endsWith(".md"))
  .map((name) => path.join(phaseZeroDir, name));
const files = [
  "README.md",
  "DEVELOPMENT_STATUS.md",
  "TASKS.md",
  "PHASE0_CONFIRMATION.md",
].map((name) => path.join(root, name)).concat(phaseZeroFiles, [
  path.join(root, "docs", "research", "amazon-data-access-2026-12-16.md"),
]);

let checked = 0;
const failures = [];

for (const file of files) {
  const markdown = await readFile(file, "utf8");
  const links = markdown.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g);
  for (const match of links) {
    const target = match[1].trim().split(/\s+/)[0].replace(/^<|>$/g, "");
    if (!target || target.startsWith("#") || /^[a-z][a-z\d+.-]*:/i.test(target)) continue;
    const withoutAnchor = target.split("#")[0].split("?")[0];
    if (!withoutAnchor) continue;
    const resolved = path.resolve(path.dirname(file), decodeURIComponent(withoutAnchor));
    checked += 1;
    try {
      await access(resolved);
    } catch {
      failures.push(`${path.relative(root, file)} -> ${target}`);
    }
  }
}

if (failures.length) {
  console.error(`Broken local Markdown links:\n${failures.join("\n")}`);
  process.exit(1);
}

console.log(`Documentation link check passed: ${checked} links across ${files.length} files.`);
