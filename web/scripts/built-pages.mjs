// Compares a built company page with the export it was built from: one table
// row per revision, in order, each showing the right figure, values, change
// and quirk label, and linking to exactly the right SEC filings. Uses the
// site's own formatting and link code, so a page can only pass by showing what
// the site means to show.
import { COMPANY_COPY } from "../src/lib/copy.ts";
import { formatPercent, formatValue } from "../src/lib/format.ts";
import { companyFilingsUrl, filingUrl } from "../src/lib/sec.ts";
import { reportsInBetweenDetail } from "../src/lib/steps.ts";

// React escapes these five characters in text and attributes, and separates
// adjacent text with an empty comment.
const ESCAPES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'" };
const ESCAPE = /&(?:amp|lt|gt|quot|#x27);/g;
const TEXT_SEPARATOR = /<!-- -->/g;
const TAG = /<[^>]*>/g;
const HREF = /href="([^"]*)"/g;
export const FILING_URL =
  /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/(\d+)\/(\d{18})\/(\d{10}-\d{2}-\d{6})-index\.htm$/;
const SEC_LINK_PREFIX = "https://www.sec.gov/";
const POLICY_META = '<meta http-equiv="Content-Security-Policy"';

export const unescapeHtml = (html) => html.replace(ESCAPE, (escape) => ESCAPES[escape]);
export const textOf = (html) => unescapeHtml(html.replace(TEXT_SEPARATOR, "").replace(TAG, ""));
export const hrefsIn = (html) => [...html.matchAll(HREF)].map(([, href]) => unescapeHtml(href));
const cellsIn = (html, pattern) => [...html.matchAll(pattern)].map(([, cell]) => textOf(cell));

/** Problems with one filing link, or [] for a well-formed link to this company's filing. */
export function filingLinkProblems(cik, href) {
  const match = FILING_URL.exec(href);
  if (!match) return [`malformed filing link ${href}`];
  const [, linkCik, folder, accession] = match;
  if (Number(linkCik) !== cik) return [`filing link for another company ${href}`];
  if (folder !== accession.replaceAll("-", "")) return [`folder and accession differ ${href}`];
  return [];
}

export function rowProblems(cik, revision, rowHtml) {
  const problems = [];
  const expectedHrefs = [...reportsInBetweenDetail(revision), revision.first, revision.latest].map(
    (publication) => filingUrl(cik, publication.accession),
  );
  if (JSON.stringify(hrefsIn(rowHtml)) !== JSON.stringify(expectedHrefs)) problems.push("filing links differ");
  // The figure cell opens with the name, then the SEC's tag.
  const [figureHtml = ""] = [...rowHtml.matchAll(/<th scope="row">([\s\S]*?)<\/th>/g)].map(([, cell]) => cell);
  const [name, tag] = cellsIn(figureHtml, /<span[^>]*>([\s\S]*?)<\/span>/g);
  if (name !== (revision.label ?? revision.tag) || tag !== revision.tag) problems.push("figure name differs");
  const change =
    revision.relativeChange === null ? COMPANY_COPY.changeFromZero : formatPercent(revision.relativeChange);
  const expectedNumbers = [
    `${formatValue(revision.first.value)} ${revision.unit}`,
    `${formatValue(revision.latest.value)} ${revision.unit}`,
    change,
  ];
  const numbers = cellsIn(rowHtml, /<td class="num">([\s\S]*?)<\/td>/g);
  if (JSON.stringify(numbers) !== JSON.stringify(expectedNumbers)) problems.push("values or change differ");
  if (rowHtml.includes('class="quirk"') !== revision.quirks.length > 0) problems.push("quirk label differs");
  return problems;
}

function tableRows(html) {
  const bodies = html.split("<tbody>");
  if (bodies.length !== 2) return null;
  return bodies[1].split("</tbody>")[0].split("<tr>").slice(1);
}

/** Every difference between a built company page and its export file. */
export function pageProblems(company, html) {
  const problems = [];
  if (!html.includes(POLICY_META)) problems.push("no Content-Security-Policy");
  const [heading] = cellsIn(html, /<h1[^>]*>([\s\S]*?)<\/h1>/g);
  if (heading !== company.name) problems.push(`heading ${heading}`);
  const secLinks = hrefsIn(html).filter((href) => href.startsWith(SEC_LINK_PREFIX));
  const companyLink = companyFilingsUrl(company.cik);
  if (!secLinks.includes(companyLink)) problems.push("no link to the company's SEC filings");
  for (const href of secLinks) if (href !== companyLink) problems.push(...filingLinkProblems(company.cik, href));
  const rows = tableRows(html);
  if (rows?.length !== company.revisionList.length) {
    return [...problems, `${rows?.length ?? "no"} table rows for ${company.revisionList.length} revisions`];
  }
  rows.forEach((row, position) => {
    const revision = company.revisionList[position];
    for (const problem of rowProblems(company.cik, revision, row)) problems.push(`row ${position + 1} (${revision.tag}): ${problem}`);
  });
  return problems;
}
