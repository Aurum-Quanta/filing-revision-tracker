// Every word a visitor sees or hears, as approved by the founder on 26 Dec 2026.
// Slot ids match copy-slots.md. Do not reword: changes go through the founder.
// Figures written into the text (company and change counts, dates) are checked
// against the export by npm run check:build.

// Only type imports from other modules: the build checks load this file in
// Node, which needs file extensions on runtime imports.
import type { QuirkClass } from "./types";

const SITE_NAME = "Aurum Quanta";
const COUNT_LOCALE = "en";
const count = (n: number) => n.toLocaleString(COUNT_LOCALE);
const counted = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${count(n)} ${many}`);

export const SITE_COPY = {
  searchTitle: `Filing revision tracker - ${SITE_NAME}`,
  companyTitle: (name: string) => `${name}: changed figures - ${SITE_NAME}`,
  searchDescription:
    "Search a US company and see which of its reported figures later changed, with the old value, the new value and both filings.",
  companyDescription: (name: string) =>
    `Figures ${name} reported to the SEC and later published at a different value, with links to both filings.`,
  wordmark: "Filing revision tracker",
  mainSiteLink: "Aurum Quanta home",
  skipToContent: "Skip to content",
  disclaimer:
    "General factual information from public filings, not financial advice. Data may be incomplete or wrong, so check the original filing.",
  dataCoverage: "Data: SEC Financial Statement Data Sets, filings dated 3 Jan 2023 to 31 Dec 2025.",
  methodLink: "Method and limits",
  privacyLink: "Privacy",
  accessibilityLink: "Accessibility",
  codeLink: "Read the code",
  opensOnSec: "(opens on sec.gov)",
  // A14: the main site's footer wordmark, copyright and ABN lines.
  footerWordmark: { lead: "Aurum", rest: " Quanta", mark: "." },
  copyright: (year: number) => `© ${year} AurumQuanta Pty Ltd`,
  abn: "ABN 20 697 009 322",
} as const;

export const SEARCH_COPY = {
  heading: "Search a US company",
  intro:
    "See which of its reported figures later changed, with the old value, the new value and both filings. Covers 8,693 companies that filed with the SEC from January 2023 to December 2025.",
  inputLabel: "Company name or CIK",
  inputPlaceholder: "e.g. Apple or 320193",
  hint: "Search by current or former name, or by the SEC's company number (CIK).",
  resultCount: (shown: number, total: number) =>
    shown === total
      ? counted(total, "matching company", "matching companies")
      : `showing ${count(shown)} of ${count(total)} matching companies`,
  noMatch: "No company matches. Try part of the name, a former name or the CIK.",
  changedFigures: (n: number) => counted(n, "changed figure", "changed figures"),
  noChanges: "No changed figures in filings from 2023 to 2025",
  formerNamesPrefix: "Formerly",
  cikPrefix: "CIK",
  loading: "Loading the company list…",
  loadFailed: "The company list didn't load. Check your connection and reload the page.",
  needsJavaScript: "Search needs JavaScript, which is turned off in your browser. Company pages work without it.",
} as const;

function companySummary(changed: number, quirks: number): string {
  const changes = `${counted(changed, "reported figure", "reported figures")} later changed.`;
  if (quirks === 0) return changes;
  const quirkSentence =
    quirks === 1
      ? "1 of them looks like a data quirk rather than a real revision."
      : `${count(quirks)} of them look like data quirks rather than real revisions.`;
  return `${changes} ${quirkSentence}`;
}

export const COMPANY_COPY = {
  cikPrefix: "CIK",
  formerNamesPrefix: "Formerly",
  summary: companySummary,
  changeNote:
    "A change means the company later published a different value for the same figure. It doesn't always mean a mistake: figures are also reclassified or presented differently.",
  secFilingsLink: "All this company's filings on sec.gov",
  tableCaption: "Reported figures that later changed, with the original and latest values and filings",
  columns: {
    figure: "Figure",
    period: "Period",
    originalValue: "Original value",
    originalFiling: "Original filing",
    latestValue: "Latest value",
    latestFiling: "Latest filing",
    change: "Change",
  },
  filingLink: (form: string | null, date: string) => (form ? `${form} filed ${date}` : `Filed ${date}`),
  period: {
    instant: (date: string) => `At ${date}`,
    quarter: (date: string) => `Quarter to ${date}`,
    year: (date: string) => `Year to ${date}`,
    quarters: (quarters: number, date: string) => `${quarters} quarters to ${date}`,
  },
  segmentPrefix: "Segment:",
  coregistrantPrefix: "Co-registrant:",
  changeFromZero: "From zero",
  quirkLabel: "Looks like a data quirk",
  quirkExplanation: {
    zero_origin: "First reported as zero, which may have been a placeholder.",
    extreme_change:
      "Changed by more than 10,000%. A change this large is more likely a units or scale error than a revision.",
    sign_flip: "Same size, opposite sign: often a change of sign convention, though some are real corrections.",
    rescaled: "Changed by exactly 10, 100 or 1,000 times, which points to a change of scale.",
    hyperinflation: "Reported in Argentine pesos, which are restated for inflation under IAS 29.",
    rounded_re_report: "Changed by under 1% and re-reported as a whole thousand, which points to rounding.",
  } satisfies Record<QuirkClass, string>,
  showSteps: "Every reported value",
  stepsHeading: "Each value as reported, oldest first",
  backToSearch: "Back to search",
} as const;

// D2. Each section opens with a bold lead, as approved.
export type MethodSection = {
  lead: string;
  text?: string;
  list?: readonly string[];
  after?: string;
  codeLink?: boolean;
};

const METHOD_SECTIONS: readonly MethodSection[] = [
  {
    lead: "What counts as a change.",
    text: "Companies report figures to the SEC in a structured form, and the same figure often appears again in later filings. A figure here is one company's value for one line item, period, unit and set of segment details. If a later filing publishes it at a different value from the first one, the tracker shows it as changed.",
  },
  {
    lead: "First against latest.",
    text: "The tracker compares the first value published with the latest. A figure that changed and then went back to its first value is not shown as changed. Where a figure changed more than once, every reported value is listed under it.",
  },
  {
    lead: "Small differences.",
    text: "A difference under 0.1% of the first value is treated as a change in how precisely the figure was reported, not as a change. We chose that threshold; the pipeline's write-up shows how the results move with it. A move away from zero always counts.",
  },
  {
    lead: "Data quirks.",
    text: "About 16% of changes (67,304 of 426,706) have a pattern that suggests a data issue rather than a real revision. They are shown, with a label, rather than hidden. The six patterns:",
    list: [
      "first reported as zero",
      "changed by more than 10,000%",
      "the same size with the opposite sign (some of these are real corrections)",
      "changed by exactly 10, 100 or 1,000 times",
      "reported in Argentine pesos, which are restated for inflation under IAS 29",
      "changed by under 1% and re-reported as a whole thousand",
    ],
    after: "Share counts restated after a stock split are not labelled: the figure really did change.",
  },
  {
    lead: "What it covers.",
    text: `Filings to the SEC dated 3 January 2023 to 31 December 2025, from the SEC's Financial Statement Data Sets. "First reported" means first reported in that window.`,
  },
  {
    lead: "What it misses.",
    list: [
      "Changes published after 31 December 2025. Half of all changes arrive within about a year, so the most recent figures have had the least time to change.",
      "Why a figure changed. The values alone can't tell a correction from a reclassification.",
      "A figure that moved to a different line item. It leaves no trace in the values.",
      "Whether either value is right. The tracker shows what was published, not what is true.",
    ],
  },
  {
    lead: "The code.",
    text: "The detection is open source and reproduces the published analysis exactly, row for row.",
    codeLink: true,
  },
];

export const METHOD_COPY = {
  title: `Method and limits - ${SITE_NAME}`,
  heading: "Method and limits",
  sections: METHOD_SECTIONS,
} as const;

export const NOT_FOUND_COPY = {
  heading: "Page not found",
  text: "There's no page at this address. Companies with no changed figures don't have a page; search for them to check.",
  backToSearch: "Search for a company",
} as const;
