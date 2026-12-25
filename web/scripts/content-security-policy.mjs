// Builds each page's Content-Security-Policy. Next.js puts the page's data in
// inline scripts that differ from page to page, so the policy allows exactly
// those scripts by their SHA-256 hashes instead of allowing every inline
// script. The policy goes in a <meta> tag at the top of <head>; what a <meta>
// policy cannot set (frame-ancestors) is sent as a header (cloudflare/_headers).
import { createHash } from "node:crypto";

// Directives other than script-src. Fonts, styles and the search index come
// from the tracker itself; data: images are the inline SVG icons in the CSS.
export const FIXED_DIRECTIVES = [
  "default-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
];

const CHARSET_META = '<meta charSet="utf-8"/>';
const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
const POLICY_META = /<meta http-equiv="Content-Security-Policy"/i;

// The HTML parser turns \r\n into \n before the browser hashes a script, so a
// script containing \r would be hashed differently here and blocked.
function assertNoCarriageReturn(script) {
  if (script.includes("\r")) throw new Error("inline script contains a carriage return");
}

export function inlineScriptHashes(html) {
  const hashes = new Set();
  for (const [, script] of html.matchAll(INLINE_SCRIPT)) {
    assertNoCarriageReturn(script);
    hashes.add(`'sha256-${createHash("sha256").update(script, "utf8").digest("base64")}'`);
  }
  return [...hashes];
}

export function policyFor(html) {
  const scriptSources = ["'self'", ...inlineScriptHashes(html)].join(" ");
  return [...FIXED_DIRECTIVES, `script-src ${scriptSources}`].join("; ");
}

// Returns the page with its policy inserted straight after the charset
// declaration, ahead of every script. Fails on a page it cannot place one in,
// or one that already has one, rather than publishing a page without a policy.
export function withContentSecurityPolicy(html) {
  if (POLICY_META.test(html)) throw new Error("page already has a Content-Security-Policy");
  const at = html.indexOf(CHARSET_META);
  if (at === -1 || html.indexOf(CHARSET_META, at + 1) !== -1) {
    throw new Error(`page needs exactly one ${CHARSET_META}`);
  }
  const end = at + CHARSET_META.length;
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policyFor(html)}"/>`;
  return html.slice(0, end) + meta + html.slice(end);
}
