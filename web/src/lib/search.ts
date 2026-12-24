import type { CompanySummary } from "./types";

export const MAX_RESULTS = 50;
const ONLY_DIGITS = /^\d+$/;

// Lower ranks are listed first.
const Rank = { Cik: 0, NameStarts: 1, NameContains: 2, FormerName: 3 } as const;
type Rank = (typeof Rank)[keyof typeof Rank];

export type SearchResult = { matches: CompanySummary[]; total: number };

function rankOf(company: CompanySummary, needle: string): Rank | null {
  if (ONLY_DIGITS.test(needle) && company.cik === Number(needle)) return Rank.Cik;
  const name = company.name.toLowerCase();
  if (name.startsWith(needle)) return Rank.NameStarts;
  if (name.includes(needle)) return Rank.NameContains;
  if (company.formerNames.some((former) => former.toLowerCase().includes(needle))) {
    return Rank.FormerName;
  }
  return null;
}

/** Companies matching a name, former name or CIK (leading zeros ignored). */
export function searchCompanies(
  index: CompanySummary[],
  query: string,
): SearchResult {
  const needle = query.trim().toLowerCase();
  if (!needle) return { matches: [], total: 0 };
  const ranked = index
    .map((company) => ({ company, rank: rankOf(company, needle) }))
    .filter((entry): entry is { company: CompanySummary; rank: Rank } => entry.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.company.name.localeCompare(b.company.name));
  return {
    matches: ranked.slice(0, MAX_RESULTS).map((entry) => entry.company),
    total: ranked.length,
  };
}
