// Opens built pages in a real browser and fails on anything the tracker
// promises not to do or must not get wrong: requests to other hosts, cookies,
// console errors (which include Content-Security-Policy violations), pages
// missing their policy or the headers in cloudflare/_headers, failed requests, accessibility violations (WCAG 2.1 AA), sideways page scrolling and,
// on the search page, loading the search index before anyone searches. Saves a
// screenshot of each page at each width.
//
// Usage: node scripts/check-pages.mjs <screenshot folder> [company cik...]
// Checks out/ through a local server, or set TRACKER_CHECK_ORIGIN (such as
// http://localhost:8787 for npm run worker:local) to check a running server.
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { headersFor, loadHeaders } from "./response-headers.mjs";
import { startServer } from "./serve-out.mjs";

const PORT = 4322;
const ORIGIN = process.env.TRACKER_CHECK_ORIGIN ?? `http://localhost:${PORT}`;
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "desktop", width: 1280, height: 900 },
];
const NOT_FOUND_STATUS = 404;
const SEARCH_QUERY = "apple";
const SEARCH_INDEX_PATH = "/tracker/search-index.json";
const POLICY_META = 'meta[http-equiv="Content-Security-Policy"]';
const HEADER_RULES = loadHeaders();

const [screenshotDir, ...ciks] = process.argv.slice(2);
const PAGES = [
  { name: "search", path: "/tracker/", search: SEARCH_QUERY, loadedOnSearch: SEARCH_INDEX_PATH },
  ...ciks.map((cik) => ({ name: `company-${cik}`, path: `/tracker/company/${cik}/` })),
  { name: "method", path: "/tracker/method/" },
  { name: "not-found", path: "/tracker/company/0/", status: NOT_FOUND_STATUS },
];

async function securityProblems(tab, response, urlPath) {
  const problems = [];
  const sent = await response.allHeaders();
  for (const [name, value] of Object.entries(headersFor(HEADER_RULES, urlPath))) {
    if (sent[name.toLowerCase()] !== value) problems.push(`header ${name} is ${sent[name.toLowerCase()]}`);
  }
  if ((await tab.locator(POLICY_META).count()) !== 1) problems.push("page has no Content-Security-Policy");
  return problems;
}

async function checkPage(browser, page, viewport) {
  const context = await browser.newContext({ viewport });
  const tab = await context.newPage();
  const problems = [];
  const requested = [];
  tab.on("request", (request) => {
    requested.push(request.url());
    if (!request.url().startsWith(ORIGIN)) problems.push(`request to ${request.url()}`);
  });
  tab.on("console", (message) => {
    // A page that is meant to be a 404 is logged as a failed load; that is expected.
    const isExpectedStatus = page.status && message.location().url === `${ORIGIN}${page.path}`;
    if (message.type() === "error" && !isExpectedStatus) {
      problems.push(`console error: ${message.text()}`);
    }
  });
  tab.on("response", (response) => {
    const isDocument = response.url() === `${ORIGIN}${page.path}`;
    if (response.status() >= 400 && !isDocument) problems.push(`${response.status()} ${response.url()}`);
  });

  const response = await tab.goto(`${ORIGIN}${page.path}`, { waitUntil: "networkidle" });
  const expectedStatus = page.status ?? 200;
  if (response.status() !== expectedStatus) problems.push(`status ${response.status()}, expected ${expectedStatus}`);
  problems.push(...(await securityProblems(tab, response, page.path)));
  if (page.loadedOnSearch && requested.includes(`${ORIGIN}${page.loadedOnSearch}`)) {
    problems.push(`${page.loadedOnSearch} loaded before anyone searched`);
  }
  if (page.search) {
    await tab.getByRole("searchbox").fill(page.search);
    await tab.getByRole("listitem").first().waitFor();
  }

  const overflow = await tab.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 0) problems.push(`page scrolls sideways by ${overflow}px`);
  const axe = await new AxeBuilder({ page: tab }).withTags(WCAG_TAGS).analyze();
  for (const violation of axe.violations) {
    problems.push(`axe ${violation.id}: ${violation.help} (${violation.nodes.length} elements)`);
  }
  const cookies = await context.cookies();
  if (cookies.length) problems.push(`${cookies.length} cookies set`);

  await tab.screenshot({ path: path.join(screenshotDir, `${page.name}-${viewport.name}.png`) });
  await context.close();
  return problems;
}

mkdirSync(screenshotDir, { recursive: true });
const server = process.env.TRACKER_CHECK_ORIGIN ? null : await startServer(PORT);
const browser = await chromium.launch();
let failures = 0;
for (const page of PAGES) {
  for (const viewport of VIEWPORTS) {
    const problems = await checkPage(browser, page, viewport);
    failures += problems.length;
    console.log(`${problems.length ? "FAIL" : "ok  "} ${page.name} at ${viewport.width}px`);
    for (const problem of problems) console.log(`     ${problem}`);
  }
}
await browser.close();
server?.close();
console.log(failures ? `RESULT: ${failures} PROBLEMS` : "RESULT: ALL PAGES PASS");
process.exit(failures ? 1 : 0);
