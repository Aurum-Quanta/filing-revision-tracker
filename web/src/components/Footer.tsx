import { SITE_COPY } from "@/lib/copy";
import { ACCESSIBILITY_URL, CODE_URL, PRIVACY_URL } from "@/lib/links";

const FOOTER_LINKS = [
  { href: PRIVACY_URL, label: SITE_COPY.privacyLink },
  { href: ACCESSIBILITY_URL, label: SITE_COPY.accessibilityLink },
  { href: CODE_URL, label: SITE_COPY.codeLink },
] as const;

export function Footer() {
  return (
    <footer className="bg-paper bg-grid text-ink px-gutter py-gutter border-t border-rule">
      <p className="font-mono text-[13px] max-w-xl text-ink-soft leading-relaxed">
        {SITE_COPY.disclaimer}
      </p>
      <p className="font-mono text-[13px] mt-3 max-w-xl text-ink-soft leading-relaxed">
        {SITE_COPY.dataCoverage}
      </p>
      <ul className="mt-gutter flex flex-wrap gap-5 font-mono text-2xs uppercase tracking-widest">
        {FOOTER_LINKS.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              className="text-ink-soft no-underline hover:text-accent transition-colors"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </footer>
  );
}
