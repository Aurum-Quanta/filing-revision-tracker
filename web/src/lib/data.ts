import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { CompanyRevisions } from "./types";

// Read at build time only. TRACKER_DATA_DIR points a build at another export,
// such as a small sample.
const DATA_DIR =
  process.env.TRACKER_DATA_DIR ?? path.join(process.cwd(), "..", "data", "sec");
const COMPANY_DIR = path.join(DATA_DIR, "companies");
const JSON_EXTENSION = ".json";

export function companyCiks(): string[] {
  return readdirSync(COMPANY_DIR)
    .filter((file) => file.endsWith(JSON_EXTENSION))
    .map((file) => file.slice(0, -JSON_EXTENSION.length));
}

export function readCompany(cik: string): CompanyRevisions {
  return JSON.parse(
    readFileSync(path.join(COMPANY_DIR, `${cik}${JSON_EXTENSION}`), "utf8"),
  );
}

export function readSearchIndexText(): string {
  return readFileSync(path.join(DATA_DIR, "search-index.json"), "utf8");
}
