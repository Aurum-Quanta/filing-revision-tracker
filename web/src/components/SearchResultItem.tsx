import { SEARCH_COPY } from "@/lib/copy";
import { companyHref } from "@/lib/paths";
import type { CompanySummary } from "@/lib/types";

export function SearchResultItem({ company }: { company: CompanySummary }) {
  const hasChanges = company.revisions > 0;
  return (
    <li className="py-4">
      {hasChanges ? (
        <a
          href={companyHref(company.cik)}
          className="font-display text-lg text-ink-bright hover:text-accent transition-colors"
        >
          {company.name}
        </a>
      ) : (
        <span className="font-display text-lg text-ink">{company.name}</span>
      )}
      <p className="mt-1 text-sm text-ink-soft">
        {SEARCH_COPY.cikPrefix} {company.cik}
        {" · "}
        {hasChanges ? SEARCH_COPY.changedFigures(company.revisions) : SEARCH_COPY.noChanges}
      </p>
      {company.formerNames.length > 0 && (
        <p className="mt-1 text-sm text-ink-soft">
          {SEARCH_COPY.formerNamesPrefix} {company.formerNames.join("; ")}
        </p>
      )}
    </li>
  );
}
