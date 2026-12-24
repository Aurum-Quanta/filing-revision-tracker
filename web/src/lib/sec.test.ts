import { describe, expect, it } from "vitest";
import { companyFilingsUrl, filingUrl } from "./sec";

describe("sec links", () => {
  it("builds the filing index URL from CIK and accession number", () => {
    expect(filingUrl(320193, "0000320193-24-000006")).toBe(
      "https://www.sec.gov/Archives/edgar/data/320193/000032019324000006/0000320193-24-000006-index.htm",
    );
  });
  it("builds the company filings URL", () => {
    expect(companyFilingsUrl(320193)).toBe(
      "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=320193",
    );
  });
});
