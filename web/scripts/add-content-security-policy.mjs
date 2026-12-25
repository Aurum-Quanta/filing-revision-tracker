// Adds each built page's Content-Security-Policy (see
// content-security-policy.mjs) to every HTML file in out/. Run after next build.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { withContentSecurityPolicy } from "./content-security-policy.mjs";

const OUT_DIR = path.join(import.meta.dirname, "..", "out");

let pages = 0;
for (const entry of readdirSync(OUT_DIR, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
  const file = path.join(entry.parentPath, entry.name);
  try {
    writeFileSync(file, withContentSecurityPolicy(readFileSync(file, "utf8")));
  } catch (error) {
    throw new Error(`${path.relative(OUT_DIR, file)}: ${error.message}`);
  }
  pages += 1;
}
console.log(`Added a Content-Security-Policy to ${pages} pages in out/`);
