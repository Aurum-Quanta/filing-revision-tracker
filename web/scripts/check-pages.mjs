// Opens built pages in a real browser and fails on anything the tracker
// promises not to do or must not get wrong: requests to other hosts, cookies,
// console errors, failed requests, accessibility violations (WCAG 2.1 AA) and
// sideways page scrolling. Saves a screenshot of each page at each width.
//
// Usage: node scripts/check-pages.mjs <screenshot folder> [company cik...]
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startServer } from "./serve-out.mjs";

const PORT = 4322;
const ORIGIN = `http://localhost:${PORT}`;
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "desktop", width: 1280, height: 900 },
];
const NOT_FOUND_STATUS = 404;
const SEARCH_QUERY = "apple";

const [screenshotDir, ...ciks] = process.argv.slice(2);
const PAGES = [
  { name: "search", path: "/tracker/", search: SEARCH_QUERY },
  ...ciks.map((cik) => ({ name: `company-${cik}`, path: `/tracker/company/${cik}/` })),
  { name: "not-found", path: "/tracker/company/0/", status: NOT_FOUND_STATUS },
];

async function checkPage(browser, page, viewport) {
  const context = await browser.newContext({ viewport });
  const tab = await context.newPage();
  const problems = [];
  tab.on("request", (request) => {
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
const server = await startServer(PORT);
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
server.close();
console.log(failures ? `RESULT: ${failures} PROBLEMS` : "RESULT: ALL PAGES PASS");
process.exit(failures ? 1 : 0);
