// Reads the Cloudflare _headers file so local checks serve the same headers as
// production. Understands only what the tracker's file uses: exact paths and
// paths ending in *, each followed by indented "Name: value" lines. Anything
// else fails loudly rather than being served differently from production.
import { readFileSync } from "node:fs";
import path from "node:path";

export const HEADERS_FILE = path.join(import.meta.dirname, "..", "cloudflare", "_headers");
const SPLAT = "*";

function parsePattern(line) {
  const isSupported = line.startsWith("/") && !line.includes(":") && !line.slice(0, -1).includes(SPLAT);
  if (!isSupported) throw new Error(`unsupported _headers path: ${line}`);
  return line.endsWith(SPLAT)
    ? { prefix: line.slice(0, -SPLAT.length), headers: {} }
    : { exact: line, headers: {} };
}

export function parseHeaders(text) {
  const rules = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (rawLine === line) {
      rules.push(parsePattern(line));
      continue;
    }
    const separator = line.indexOf(":");
    if (!rules.length || separator < 1) throw new Error(`unsupported _headers line: ${line}`);
    rules.at(-1).headers[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
  return rules;
}

export function headersFor(rules, urlPath) {
  const matching = rules.filter((rule) =>
    rule.exact ? rule.exact === urlPath : urlPath.startsWith(rule.prefix),
  );
  return Object.assign({}, ...matching.map((rule) => rule.headers));
}

export const loadHeaders = () => parseHeaders(readFileSync(HEADERS_FILE, "utf8"));
