import { FilingLink } from "@/components/FilingLink";
import { COMPANY_COPY } from "@/lib/copy";
import { formatDate, formatValue } from "@/lib/format";
import { reportsInBetweenDetail } from "@/lib/steps";
import type { Revision } from "@/lib/types";

function QuirkNote({ revision }: { revision: Revision }) {
  if (revision.quirks.length === 0) return null;
  return (
    <>
      <span className="quirk">{COMPANY_COPY.quirkLabel}</span>
      {revision.quirks.map((quirk) => (
        <span key={quirk} className="detail">
          {COMPANY_COPY.quirkExplanation[quirk]}
        </span>
      ))}
    </>
  );
}

function StepsDetail({ cik, revision }: { cik: number; revision: Revision }) {
  const reports = reportsInBetweenDetail(revision);
  if (reports.length === 0) return null;
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-accent">{COMPANY_COPY.showSteps}</summary>
      <p className="mt-2 text-ink-soft">{COMPANY_COPY.stepsHeading}</p>
      <ol className="mt-1 space-y-1">
        {reports.map((step) => (
          <li key={step.accession + step.filed}>
            {formatDate(step.filed)}: {formatValue(step.value)} {revision.unit} (
            <FilingLink cik={cik} publication={step} />)
          </li>
        ))}
      </ol>
    </details>
  );
}

export function FigureCell({ cik, revision }: { cik: number; revision: Revision }) {
  return (
    <th scope="row">
      <span className="text-ink-bright">{revision.label ?? revision.tag}</span>
      <span className="detail">{revision.tag}</span>
      {revision.segments && (
        <span className="detail">
          {COMPANY_COPY.segmentPrefix} {revision.segments}
        </span>
      )}
      {revision.coregistrant && (
        <span className="detail">
          {COMPANY_COPY.coregistrantPrefix} {revision.coregistrant}
        </span>
      )}
      <QuirkNote revision={revision} />
      <StepsDetail cik={cik} revision={revision} />
    </th>
  );
}
