"use client";

import { useCallback, useId, useMemo, useState } from "react";
import { SearchResultItem } from "@/components/SearchResultItem";
import { SEARCH_COPY } from "@/lib/copy";
import { searchCompanies } from "@/lib/search";
import type { CompanySummary } from "@/lib/types";

const SEARCH_INDEX_URL = `${process.env.TRACKER_BASE_PATH}/search-index.json`;

type LoadState = "idle" | "loading" | "ready" | "failed";

// The index is fetched when a visitor first focuses the search box, not when the
// page opens, so a visit that never searches does not download it. Focusing the
// box again after a failed load tries again.
function useSearchIndex(): [CompanySummary[], LoadState, () => void] {
  const [index, setIndex] = useState<CompanySummary[]>([]);
  const [state, setState] = useState<LoadState>("idle");
  const load = useCallback(() => {
    if (state === "loading" || state === "ready") return;
    setState("loading");
    fetch(SEARCH_INDEX_URL)
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((companies: CompanySummary[]) => {
        setIndex(companies);
        setState("ready");
      })
      .catch(() => setState("failed"));
  }, [state]);
  return [index, state, load];
}

export function SearchBox() {
  const [index, state, loadIndex] = useSearchIndex();
  const [query, setQuery] = useState("");
  const inputId = useId();
  const hintId = useId();
  const result = useMemo(() => searchCompanies(index, query), [index, query]);

  let status = "";
  if (state === "loading") status = SEARCH_COPY.loading;
  else if (state === "failed") status = SEARCH_COPY.loadFailed;
  else if (query.trim()) {
    status = result.total
      ? SEARCH_COPY.resultCount(result.matches.length, result.total)
      : SEARCH_COPY.noMatch;
  }

  return (
    <div className="mt-gutter">
      <label htmlFor={inputId} className="block font-mono text-xs uppercase tracking-widest text-ink-soft">
        {SEARCH_COPY.inputLabel}
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        onFocus={loadIndex}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={SEARCH_COPY.inputPlaceholder}
        aria-describedby={hintId}
        autoComplete="off"
        spellCheck={false}
        className="mt-3 w-full bg-paper-2 border border-rule px-4 py-3 font-mono text-ink placeholder:text-ink-soft focus:border-accent"
      />
      <p id={hintId} className="mt-2 text-sm text-ink-soft">
        {SEARCH_COPY.hint}
      </p>
      <p role="status" className="mt-6 text-sm text-ink-soft min-h-[1.5em]">
        {status}
      </p>
      <ul className="mt-2 divide-y divide-rule border-y border-rule empty:border-0">
        {result.matches.map((company) => (
          <SearchResultItem key={company.cik} company={company} />
        ))}
      </ul>
    </div>
  );
}
