// Opens a sample of the SEC links on built pages on sec.gov itself: filing
// links from companies spread across the whole build, and a few links to a
// company's list of filings. Identifies itself as the SEC asks automated
// clients to, and stays far below the SEC's limit of 10 requests a second.
//
// Usage, from the repository root, after a build:
//   scripts/with-sec-contact.sh npm --prefix web run check:links
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { FILING_URL, hrefsIn } from "./built-pages.mjs";

const COMPANY_DIR = path.join(import.meta.dirname, "..", "out", "company");
const FILING_LINK_SAMPLE = 45;
const COMPANY_LINK_SAMPLE = 5;
const REQUEST_INTERVAL_MS = 1000;
const SEC_ORIGIN = "https://www.sec.gov/";
const COMPANY_LINK_PREFIX = `${SEC_ORIGIN}cgi-bin/browse-edgar?`;
// Spreads picks over each page's links, so the sample mixes first, latest and
// in-between filings.
const LINK_SPREAD = 7;

const userAgent = process.env.SEC_USER_AGENT;
if (!userAgent) {
  console.error("SEC_USER_AGENT is not set: run through scripts/with-sec-contact.sh");
  process.exit(1);
}

function evenlySpaced(items, count) {
  const step = Math.max(1, Math.floor(items.length / count));
  return items.filter((_, position) => position % step === 0).slice(0, count);
}

// A filing link must reach a page that shows its accession number. A
// company link redirects to the SEC's company page, which builds its content
// in the browser, so it must land on sec.gov with the company's CIK in the address.
function sampleLinks() {
  const ciks = readdirSync(COMPANY_DIR).sort((a, b) => Number(a) - Number(b));
  const samples = evenlySpaced(ciks, FILING_LINK_SAMPLE).map((cik, position) => {
    const html = readFileSync(path.join(COMPANY_DIR, cik, "index.html"), "utf8");
    const filingLinks = hrefsIn(html).filter((href) => FILING_URL.test(href));
    const href = filingLinks[(position * LINK_SPREAD) % filingLinks.length];
    return { href, accepts: (url, body) => body.includes(FILING_URL.exec(href)[3]) };
  });
  for (const cik of evenlySpaced(ciks, COMPANY_LINK_SAMPLE)) {
    const html = readFileSync(path.join(COMPANY_DIR, cik, "index.html"), "utf8");
    const href = hrefsIn(html).find((link) => link.startsWith(COMPANY_LINK_PREFIX));
    samples.push({ href, accepts: (url) => new URL(url).searchParams.get("CIK") === cik });
  }
  return samples;
}

async function linkProblem({ href, accepts }) {
  try {
    const response = await fetch(href, { headers: { "User-Agent": userAgent } });
    const body = await response.text();
    if (response.status !== 200) return `${response.status} ${href}`;
    if (!response.url.startsWith(SEC_ORIGIN)) return `left sec.gov: ${href} -> ${response.url}`;
    if (!accepts(response.url, body)) return `unexpected page: ${href} -> ${response.url}`;
    return null;
  } catch (error) {
    return `${error.message} ${href}`;
  }
}

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const samples = sampleLinks();
const problems = [];
for (const sample of samples) {
  const problem = await linkProblem(sample);
  console.log(`${problem ? "FAIL" : "ok  "} ${sample.href}`);
  if (problem) problems.push(problem);
  await pause(REQUEST_INTERVAL_MS);
}
for (const problem of problems) console.log(`  ${problem}`);
console.log(
  problems.length ? `RESULT: ${problems.length} OF ${samples.length} LINKS FAILED` : `RESULT: ALL ${samples.length} LINKS WORK`,
);
process.exit(problems.length ? 1 : 0);
