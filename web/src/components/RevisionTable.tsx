"use client";

// A client component so the page carries its rows once as compact data for
// React, rather than a second copy of every rendered cell. Rows are still
// rendered into the HTML at build time, so they show without JavaScript.

import { FigureCell } from "@/components/FigureCell";
import { FilingLink } from "@/components/FilingLink";
import { COMPANY_COPY } from "@/lib/copy";
import { formatPercent, formatValue } from "@/lib/format";
import { describePeriod } from "@/lib/period";
import type { Revision } from "@/lib/types";

const COLUMN_HEADINGS = Object.values(COMPANY_COPY.columns);

function figureKey(revision: Revision): string {
  return [
    revision.tag,
    revision.segments,
    revision.coregistrant,
    revision.periodEnd,
    revision.quarters,
    revision.unit,
  ].join("|");
}

function Value({ value, unit }: { value: string; unit: string }) {
  return (
    <td className="num">
      {formatValue(value)} <span className="unit">{unit}</span>
    </td>
  );
}

function RevisionRow({ cik, revision }: { cik: number; revision: Revision }) {
  return (
    <tr>
      <FigureCell cik={cik} revision={revision} />
      <td className="when">{describePeriod(revision.quarters, revision.periodEnd)}</td>
      <Value value={revision.first.value} unit={revision.unit} />
      <td className="when">
        <FilingLink cik={cik} publication={revision.first} />
      </td>
      <Value value={revision.latest.value} unit={revision.unit} />
      <td className="when">
        <FilingLink cik={cik} publication={revision.latest} />
      </td>
      <td className="num">
        {revision.relativeChange === null
          ? COMPANY_COPY.changeFromZero
          : formatPercent(revision.relativeChange)}
      </td>
    </tr>
  );
}

export function RevisionTable({ cik, revisions }: { cik: number; revisions: Revision[] }) {
  return (
    <div
      className="table-scroll mt-gutter"
      role="region"
      aria-label={COMPANY_COPY.tableCaption}
      tabIndex={0}
    >
      <table className="revisions">
        <caption className="sr-only">{COMPANY_COPY.tableCaption}</caption>
        <thead>
          <tr>
            {COLUMN_HEADINGS.map((heading) => (
              <th key={heading} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {revisions.map((revision) => (
            <RevisionRow key={figureKey(revision)} cik={cik} revision={revision} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
