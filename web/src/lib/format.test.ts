import { describe, expect, it } from "vitest";
import { formatDate, formatPercent, formatValue, keepOnOneLine } from "./format";

const MINUS = "\u2212";

describe("formatValue", () => {
  it("groups thousands without rounding", () => {
    expect(formatValue("3758000000")).toBe("3,758,000,000");
    expect(formatValue("12345678901234567890.123")).toBe("12,345,678,901,234,567,890.123");
  });
  it("keeps small and fractional values exact", () => {
    expect(formatValue("0")).toBe("0");
    expect(formatValue("999")).toBe("999");
    expect(formatValue("0.0001")).toBe("0.0001");
  });
  it("uses a true minus sign", () => {
    expect(formatValue("-91439.43")).toBe(`${MINUS}91,439.43`);
  });
});

describe("formatPercent", () => {
  it("signs increases and decreases", () => {
    expect(formatPercent("0.034859")).toBe("+3.5%");
    expect(formatPercent("-0.095238")).toBe(`${MINUS}9.5%`);
  });
  it("groups very large percentages", () => {
    expect(formatPercent("999")).toBe("+99,900.0%");
  });
});

describe("formatDate", () => {
  it("writes day, short month and year, independent of time zone", () => {
    expect(formatDate("2023-02-03")).toBe("3 Feb 2023");
    expect(formatDate("2025-12-31")).toBe("31 Dec 2025");
  });
  it("abbreviates every month to three letters", () => {
    const months = Array.from({ length: 12 }, (_, i) =>
      formatDate(`2024-${String(i + 1).padStart(2, "0")}-01`).split(" ")[1],
    );
    expect(months.join(" ")).toBe("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec");
  });
});

describe("keepOnOneLine", () => {
  it("joins words with no-break spaces", () => {
    expect(keepOnOneLine("3 Feb 2023")).toBe("3\u00a0Feb\u00a02023");
  });
});
