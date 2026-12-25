import { describe, expect, it } from "vitest";
import { COMPANY_COPY, SEARCH_COPY } from "./copy";

describe("counted copy", () => {
  it("states the result count, singular and plural, and when not all are shown", () => {
    expect(SEARCH_COPY.resultCount(1, 1)).toBe("1 matching company");
    expect(SEARCH_COPY.resultCount(12, 12)).toBe("12 matching companies");
    expect(SEARCH_COPY.resultCount(50, 1234)).toBe("showing 50 of 1,234 matching companies");
  });

  it("counts changed figures in a search result", () => {
    expect(SEARCH_COPY.changedFigures(1)).toBe("1 changed figure");
    expect(SEARCH_COPY.changedFigures(2721)).toBe("2,721 changed figures");
  });

  it("leaves the quirk sentence out of the summary when there are none", () => {
    expect(COMPANY_COPY.summary(3, 0)).toBe("3 reported figures later changed.");
    expect(COMPANY_COPY.summary(1, 0)).toBe("1 reported figure later changed.");
  });

  it("states quirks in the summary, singular and plural", () => {
    expect(COMPANY_COPY.summary(2721, 1)).toBe(
      "2,721 reported figures later changed. 1 of them looks like a data quirk rather than a real revision.",
    );
    expect(COMPANY_COPY.summary(1500, 1200)).toBe(
      "1,500 reported figures later changed. 1,200 of them look like data quirks rather than real revisions.",
    );
  });
});

describe("filing link text", () => {
  it("names the form when it is known", () => {
    expect(COMPANY_COPY.filingLink("10-K", "3 Feb 2023")).toBe("10-K filed 3 Feb 2023");
  });

  it("gives the date alone when the form is unknown", () => {
    expect(COMPANY_COPY.filingLink(null, "3 Feb 2023")).toBe("Filed 3 Feb 2023");
  });
});
