import { SearchBox } from "@/components/SearchBox";
import { SEARCH_COPY } from "@/lib/copy";

export default function SearchPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl md:text-5xl text-ink-bright leading-tight">
        {SEARCH_COPY.heading}
      </h1>
      <p className="mt-6 text-ink leading-relaxed">{SEARCH_COPY.intro}</p>
      <noscript>
        <p className="mt-6 text-accent">{SEARCH_COPY.needsJavaScript}</p>
      </noscript>
      <SearchBox />
    </div>
  );
}
