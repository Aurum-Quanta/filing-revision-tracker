import { COMPANY_COPY, SITE_COPY } from "@/lib/copy";
import { formatDate, keepOnOneLine } from "@/lib/format";
import { filingUrl } from "@/lib/sec";
import type { Publication } from "@/lib/types";

// noreferrer: sec.gov is not told which tracker page the visitor came from.
export function FilingLink({ cik, publication }: { cik: number; publication: Publication }) {
  return (
    <a href={filingUrl(cik, publication.accession)} rel="noreferrer">
      {COMPANY_COPY.filingLink(publication.form, keepOnOneLine(formatDate(publication.filed)))}
      <span className="sr-only"> {SITE_COPY.opensOnSec}</span>
    </a>
  );
}
