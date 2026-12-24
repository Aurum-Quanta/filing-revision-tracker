import { describe, expect, it } from "vitest";
import { MAX_RESULTS, searchCompanies } from "./search";
import type { CompanySummary } from "./types";

const company = (cik: number, name: string, formerNames: string[] = []): CompanySummary => ({
  cik,
  name,
  formerNames,
  revisions: 1,
});

const INDEX = [
  company(320193, "APPLE INC"),
  company(1, "PINEAPPLE HOLDINGS"),
  company(2, "ORCHARD CORP", ["APPLE ORCHARD LTD"]),
  company(3, "BANANA CO"),
];

describe("searchCompanies", () => {
  it("ranks names that start with the query before names that contain it, then former names", () => {
    const names = searchCompanies(INDEX, "apple").matches.map((match) => match.name);
    expect(names).toEqual(["APPLE INC", "PINEAPPLE HOLDINGS", "ORCHARD CORP"]);
  });
  it("finds a CIK with or without leading zeros", () => {
    expect(searchCompanies(INDEX, "0000320193").matches[0].name).toBe("APPLE INC");
    expect(searchCompanies(INDEX, "320193").matches[0].name).toBe("APPLE INC");
  });
  it("returns nothing for a blank query", () => {
    expect(searchCompanies(INDEX, "   ")).toEqual({ matches: [], total: 0 });
  });
  it("caps the list but reports the full count", () => {
    const many = Array.from({ length: MAX_RESULTS + 10 }, (_, i) => company(i + 10, `ACME ${i}`));
    const result = searchCompanies(many, "acme");
    expect(result.matches).toHaveLength(MAX_RESULTS);
    expect(result.total).toBe(MAX_RESULTS + 10);
  });
});
