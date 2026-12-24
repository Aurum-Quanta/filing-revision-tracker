// Removes the navigation payloads Next.js writes beside each page (index.txt
// and __next.*.txt). The tracker links its pages with plain anchors, so every
// visit loads a page's HTML, which carries everything it needs; these files are
// never requested. Kept, they would take 7,544 company pages past the host's
// limit of 20,000 files.
import { readdirSync, rmSync } from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(import.meta.dirname, "..", "out");

const isNavigationPayload = (name) =>
  name === "index.txt" || (name.startsWith("__next.") && name.endsWith(".txt"));

let removed = 0;
for (const entry of readdirSync(OUT_DIR, { recursive: true, withFileTypes: true })) {
  if (entry.isFile() && isNavigationPayload(entry.name)) {
    rmSync(path.join(entry.parentPath, entry.name));
    removed += 1;
  }
}
console.log(`Removed ${removed} navigation payload files from out/`);
