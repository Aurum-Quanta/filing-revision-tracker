import { SITE_COPY } from "@/lib/copy";
import { MAIN_SITE_URL } from "@/lib/links";
import { trackerHref } from "@/lib/paths";

export function Header() {
  return (
    <header className="bg-paper bg-grid border-b border-rule px-gutter py-5 flex flex-wrap items-center justify-between gap-4">
      <a
        href={trackerHref("/")}
        className="font-display text-xl text-ink-bright no-underline hover:text-accent transition-colors"
      >
        {SITE_COPY.wordmark}
      </a>
      <a
        href={MAIN_SITE_URL}
        className="font-mono text-xs uppercase tracking-widest text-ink-soft no-underline hover:text-accent transition-colors"
      >
        {SITE_COPY.mainSiteLink}
      </a>
    </header>
  );
}
