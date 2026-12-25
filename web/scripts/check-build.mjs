// Checks a finished build in out/ against the export it was built from and
// against the host's limits: one page per company with revisions and no
// others, every page matching its export file row for row (built-pages.mjs),
// well-formed links to the SEC, the search index served unchanged, figures in
// the copy matching the export (copy-facts.mjs), and file count and sizes
// within Cloudflare's free plan. Reads files only.
//
// Usage: npm run check:build (after npm run build)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { pageProblems } from "./built-pages.mjs";
import { copyFactProblems } from "./copy-facts.mjs";

const WEB_DIR = path.join(import.meta.dirname, "..");
const OUT_DIR = path.join(WEB_DIR, "out");
const DATA_DIR = process.env.TRACKER_DATA_DIR ?? path.join(WEB_DIR, "..", "data", "sec");
// Cloudflare Workers static assets, free plan.
const MAX_FILES = 20_000;
const BYTES_PER_MIB = 1024 * 1024;
const MAX_FILE_BYTES = 25 * BYTES_PER_MIB;
const PROBLEMS_SHOWN = 20;
const JSON_EXTENSION = ".json";
const isNavigationPayload = (name) => name === "index.txt" || /^__next\..*\.txt$/.test(name);

function hostLimitProblems() {
  const files = readdirSync(OUT_DIR, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const sizes = files.map((entry) => statSync(path.join(entry.parentPath, entry.name)).size);
  const largest = Math.max(...sizes);
  console.log(
    `files: ${files.length.toLocaleString("en")} of ${MAX_FILES.toLocaleString("en")}; ` +
      `largest ${(largest / BYTES_PER_MIB).toFixed(2)} MiB; ` +
      `all ${(sizes.reduce((sum, size) => sum + size, 0) / BYTES_PER_MIB).toFixed(0)} MiB`,
  );
  const problems = [];
  if (files.length > MAX_FILES) problems.push(`${files.length} files, over ${MAX_FILES}`);
  if (largest > MAX_FILE_BYTES) problems.push(`a file of ${largest} bytes, over ${MAX_FILE_BYTES}`);
  const payloads = files.filter((entry) => isNavigationPayload(entry.name));
  if (payloads.length) problems.push(`${payloads.length} navigation payload files left`);
  return problems;
}

function companyPageProblems() {
  const companyDir = path.join(DATA_DIR, "companies");
  const exported = readdirSync(companyDir).map((file) => path.basename(file, JSON_EXTENSION)).sort();
  const built = readdirSync(path.join(OUT_DIR, "company")).sort();
  const problems = [];
  if (JSON.stringify(built) !== JSON.stringify(exported)) {
    problems.push(`${built.length} company pages for ${exported.length} export files, or different companies`);
  }
  let revisions = 0;
  let withQuirk = 0;
  for (const cik of exported) {
    const company = JSON.parse(readFileSync(path.join(companyDir, `${cik}${JSON_EXTENSION}`), "utf8"));
    withQuirk += company.revisionList.filter((revision) => revision.quirks.length).length;
    const page = path.join(OUT_DIR, "company", cik, "index.html");
    if (!existsSync(page)) continue;
    revisions += company.revisionList.length;
    problems.push(...pageProblems(company, readFileSync(page, "utf8")).map((problem) => `company ${cik}: ${problem}`));
  }
  console.log(`company pages: ${exported.length.toLocaleString("en")}; rows checked: ${revisions.toLocaleString("en")}`);
  const manifest = JSON.parse(readFileSync(path.join(DATA_DIR, "manifest.json"), "utf8"));
  return [...problems, ...copyFactProblems(manifest, withQuirk)];
}

function sitePageProblems() {
  const problems = [];
  const served = path.join(OUT_DIR, "search-index.json");
  const exported = path.join(DATA_DIR, "search-index.json");
  if (!existsSync(served) || !readFileSync(served).equals(readFileSync(exported))) {
    problems.push("search-index.json differs from the export");
  }
  for (const page of ["index.html", "404.html", "method/index.html"]) {
    if (!existsSync(path.join(OUT_DIR, page))) problems.push(`${page} missing`);
  }
  return problems;
}

const problems = [...hostLimitProblems(), ...sitePageProblems(), ...companyPageProblems()];
for (const problem of problems.slice(0, PROBLEMS_SHOWN)) console.log(`  ${problem}`);
console.log(problems.length ? `RESULT: ${problems.length} PROBLEMS` : "RESULT: BUILD MATCHES THE EXPORT");
process.exit(problems.length ? 1 : 0);
