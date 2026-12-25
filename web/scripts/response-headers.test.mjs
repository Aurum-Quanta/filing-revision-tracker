import { describe, expect, it } from "vitest";
import { headersFor, loadHeaders, parseHeaders } from "./response-headers.mjs";

const RULES = parseHeaders(`# comment
/tracker/*
  X-Content-Type-Options: nosniff
  Content-Security-Policy: frame-ancestors 'none'

/tracker/exact
  Referrer-Policy: no-referrer
`);

describe("parseHeaders and headersFor", () => {
  it("applies a splat rule to every path under it", () => {
    expect(headersFor(RULES, "/tracker/company/320193/")).toEqual({
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "frame-ancestors 'none'",
    });
  });

  it("merges every matching rule", () => {
    expect(headersFor(RULES, "/tracker/exact")).toMatchObject({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
  });

  it("applies nothing outside the rules' paths", () => {
    expect(headersFor(RULES, "/elsewhere")).toEqual({});
  });

  it.each(["/movies/:title", "https://example.com/*", "/a/*/b"])(
    "refuses a path syntax it does not implement: %s",
    (pattern) => expect(() => parseHeaders(`${pattern}\n  X-A: b\n`)).toThrow(/unsupported/),
  );

  it("refuses a header line before any path", () => {
    expect(() => parseHeaders("  X-A: b\n")).toThrow(/unsupported/);
  });
});

describe("the tracker's _headers file", () => {
  it("covers every tracker URL with the security headers", () => {
    expect(Object.keys(headersFor(loadHeaders(), "/tracker/"))).toEqual([
      "Content-Security-Policy",
      "X-Frame-Options",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Cross-Origin-Opener-Policy",
    ]);
  });
});
