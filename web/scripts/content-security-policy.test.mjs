import { describe, expect, it } from "vitest";
import {
  FIXED_DIRECTIVES,
  inlineScriptHashes,
  policyFor,
  withContentSecurityPolicy,
} from "./content-security-policy.mjs";

// SHA-256 of the empty string, base64: a published constant, not computed here.
const EMPTY_SCRIPT_HASH = "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='";
const CHARSET = '<meta charSet="utf-8"/>';
const page = (head, body = "") => `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;

describe("inlineScriptHashes", () => {
  it("hashes the text of each inline script", () => {
    expect(inlineScriptHashes(page("", "<script></script>"))).toEqual([EMPTY_SCRIPT_HASH]);
  });

  it("hashes scripts with attributes but no src", () => {
    expect(inlineScriptHashes(page("", '<script id="_R_"></script>'))).toEqual([EMPTY_SCRIPT_HASH]);
  });

  it("leaves out scripts loaded from a file", () => {
    expect(inlineScriptHashes(page('<script src="/tracker/a.js" async=""></script>'))).toEqual([]);
  });

  it("lists a repeated script once", () => {
    expect(inlineScriptHashes(page("", "<script>1</script><script>1</script>"))).toHaveLength(1);
  });

  it("refuses a script containing a carriage return", () => {
    expect(() => inlineScriptHashes(page("", "<script>a\r\nb</script>"))).toThrow(/carriage return/);
  });
});

describe("policyFor", () => {
  it("allows the tracker's own files and the page's inline scripts only", () => {
    expect(policyFor(page("", "<script></script>"))).toBe(
      [...FIXED_DIRECTIVES, `script-src 'self' ${EMPTY_SCRIPT_HASH}`].join("; "),
    );
  });
});

describe("withContentSecurityPolicy", () => {
  it("puts the policy straight after the charset, ahead of every script", () => {
    const html = withContentSecurityPolicy(page(`${CHARSET}<script></script>`));
    const policyAt = html.indexOf('<meta http-equiv="Content-Security-Policy"');
    expect(policyAt).toBe(html.indexOf(CHARSET) + CHARSET.length);
    expect(policyAt).toBeLessThan(html.indexOf("<script>"));
  });

  it("refuses a page without a charset declaration", () => {
    expect(() => withContentSecurityPolicy(page("<script></script>"))).toThrow(/charSet/);
  });

  it("refuses a page that already has a policy", () => {
    const once = withContentSecurityPolicy(page(CHARSET));
    expect(() => withContentSecurityPolicy(once)).toThrow(/already/);
  });
});
