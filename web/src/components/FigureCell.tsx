import { FilingLink } from "@/components/FilingLink";
import { COMPANY_COPY } from "@/lib/copy";
import { formatDate, formatValue } from "@/lib/format";
import type { Revision } from "@/lib/types";

// An in-between list only exists when the value changed more than once.
const MIN_STEPS_FOR_DETAIL = 2;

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
  if (revision.steps.length < MIN_STEPS_FOR_DETAIL) return null;
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-accent">{COMPANY_COPY.showSteps}</summary>
      <p className="mt-2 text-ink-soft">{COMPANY_COPY.stepsHeading}</p>
      <ol className="mt-1 space-y-1">
        {[revision.first, ...revision.steps].map((step) => (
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
