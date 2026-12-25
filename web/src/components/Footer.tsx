import { SITE_COPY } from "@/lib/copy";
import { ACCESSIBILITY_URL, CODE_URL, PRIVACY_URL } from "@/lib/links";
import { METHOD_HREF } from "@/lib/paths";

// Set when the site is built, as on the main site.
const COPYRIGHT_YEAR = new Date().getFullYear();

const FOOTER_LINKS = [
  { href: METHOD_HREF, label: SITE_COPY.methodLink },
  { href: PRIVACY_URL, label: SITE_COPY.privacyLink },
  { href: ACCESSIBILITY_URL, label: SITE_COPY.accessibilityLink },
  { href: CODE_URL, label: SITE_COPY.codeLink },
] as const;

// The main site's wordmark, as text.
function Wordmark() {
  const { lead, rest, mark } = SITE_COPY.footerWordmark;
  return (
    <p className="font-display font-normal text-5xl leading-none tracking-normal">
      <span className="text-accent">{lead}</span>
      <span className="text-ink-bright">{rest}</span>
      <em className="text-accent">{mark}</em>
    </p>
  );
}

export function Footer() {
  return (
    <footer className="bg-paper bg-grid text-ink px-gutter py-gutter border-t border-rule">
      <div className="pb-gutter border-b border-rule">
        <Wordmark />
        <p className="font-mono text-[13px] mt-5 max-w-xl text-ink-soft leading-relaxed">
          {SITE_COPY.disclaimer}
        </p>
        <p className="font-mono text-[13px] mt-3 max-w-xl text-ink-soft leading-relaxed">
          {SITE_COPY.dataCoverage}
        </p>
      </div>
      <div className="pt-gutter flex flex-col md:flex-row justify-between font-mono text-2xs uppercase tracking-widest text-ink-soft gap-3">
        <p className="flex flex-col md:flex-row gap-3 md:gap-5">
          <span>{SITE_COPY.copyright(COPYRIGHT_YEAR)}</span>
          <span>{SITE_COPY.abn}</span>
        </p>
        <ul className="flex flex-wrap gap-5">
          {FOOTER_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="text-ink-soft no-underline hover:text-accent transition-colors">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
