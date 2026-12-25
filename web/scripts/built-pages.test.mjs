import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RevisionTable } from "../src/components/RevisionTable.tsx";
import { companyFilingsUrl, filingUrl } from "../src/lib/sec.ts";
import { filingLinkProblems, pageProblems, textOf } from "./built-pages.mjs";

const CIK = 320193;
const publication = (value, filed, accession) => ({ value, filed, accession, form: "10-K" });

function revision(overrides = {}) {
  return {
    tag: "Assets",
    label: "Assets & liabilities <net>",
    segments: "",
    coregistrant: "",
    periodEnd: "2023-12-31",
    quarters: 0,
    unit: "USD",
    first: publication("3000", "2024-02-01", "0000320193-24-000001"),
    latest: publication("-2000.5", "2025-02-01", "0000320193-25-000003"),
    steps: [
      publication("3300", "2024-08-01", "0000320193-24-000002"),
      publication("-2000.5", "2025-02-01", "0000320193-25-000003"),
    ],
    change: "-5000.5",
    relativeChange: "-1.666833",
    quirks: [],
    ...overrides,
  };
}

const COMPANY = {
  cik: CIK,
  name: "Apple & Co",
  formerNames: [],
  revisions: 2,
  revisionList: [
    revision(),
    revision({ tag: "Cash", label: null, relativeChange: null, quirks: ["zero_origin"], steps: [] }),
  ],
};

// A page as the build renders it, from `shown`; checked against `exported`.
function builtPage(shown) {
  const companyLink = companyFilingsUrl(CIK).replaceAll("&", "&amp;");
  const table = renderToString(createElement(RevisionTable, { cik: CIK, revisions: shown.revisionList }));
  return `<meta http-equiv="Content-Security-Policy" content=""/><h1 class="x">Apple &amp; Co</h1><a href="${companyLink}">x</a>${table}`;
}

const withFirstRow = (changes) => ({
  ...COMPANY,
  revisionList: [revision(changes), COMPANY.revisionList[1]],
});

describe("pageProblems", () => {
  it("passes a page built from the same export", () => {
    expect(pageProblems(COMPANY, builtPage(COMPANY))).toEqual([]);
  });

  it.each([
    ["a different value", { latest: publication("-2000.4", "2025-02-01", "0000320193-25-000003") }, /values or change differ/],
    ["a different change", { relativeChange: "-1.6" }, /values or change differ/],
    ["a different filing", { first: publication("3000", "2024-02-01", "0000320193-24-000009") }, /filing links differ/],
    ["a different figure name", { label: "Assets" }, /figure name differs/],
    ["a missing quirk label", { quirks: ["sign_flip"] }, /quirk label differs/],
  ])("finds %s", (_, changes, problem) => {
    expect(pageProblems(withFirstRow(changes), builtPage(COMPANY)).join("\n")).toMatch(problem);
  });

  it("finds a missing row", () => {
    const shown = { ...COMPANY, revisionList: COMPANY.revisionList.slice(0, 1) };
    expect(pageProblems(COMPANY, builtPage(shown))).toEqual(["1 table rows for 2 revisions"]);
  });

  it("finds a page for another company", () => {
    expect(pageProblems({ ...COMPANY, name: "Other" }, builtPage(COMPANY))).toContain("heading Apple & Co");
  });
});

describe("filingLinkProblems", () => {
  it("accepts the site's own filing link", () => {
    expect(filingLinkProblems(CIK, filingUrl(CIK, "0000320193-24-000001"))).toEqual([]);
  });

  it.each([
    ["another company's filing", filingUrl(1, "0000320193-24-000001"), /another company/],
    ["a malformed accession", filingUrl(CIK, "320193-24-1"), /malformed/],
    [
      "a folder that differs from the accession",
      "https://www.sec.gov/Archives/edgar/data/320193/000032019324000002/0000320193-24-000001-index.htm",
      /folder and accession differ/,
    ],
  ])("rejects %s", (_, href, problem) => {
    expect(filingLinkProblems(CIK, href).join()).toMatch(problem);
  });
});

describe("textOf", () => {
  it("reads text as a visitor sees it", () => {
    expect(textOf("<b>1,000</b><!-- --> <span>A &amp; B &#x27;c&#x27;</span>")).toBe("1,000 A & B 'c'");
  });
});
