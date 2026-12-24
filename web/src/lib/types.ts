// Shapes of the files written by sources/sec/export.py. Values are exact
// decimal strings, never JavaScript numbers.

export type Publication = {
  value: string;
  filed: string;
  accession: string;
  form: string | null;
};

export type QuirkClass =
  | "zero_origin"
  | "extreme_change"
  | "sign_flip"
  | "rescaled"
  | "hyperinflation"
  | "rounded_re_report";

export type Revision = {
  tag: string;
  label: string | null;
  segments: string;
  coregistrant: string;
  periodEnd: string;
  quarters: number;
  unit: string;
  first: Publication;
  latest: Publication;
  steps: Publication[];
  change: string;
  relativeChange: string | null;
  quirks: QuirkClass[];
};

export type CompanySummary = {
  cik: number;
  name: string;
  formerNames: string[];
  revisions: number;
};

export type CompanyRevisions = CompanySummary & { revisionList: Revision[] };
