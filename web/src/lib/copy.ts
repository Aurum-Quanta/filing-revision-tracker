// Every word a visitor sees or hears. The founder supplies all of it; slot ids
// match copy-slots.md. Until a slot's text arrives it shows its id in brackets,
// with any data it carries, so a missing slot is obvious on the page.

import type { QuirkClass } from "./types";

const placeholder = (slot: string, ...data: (string | number)[]) =>
  `[${[slot, ...data].join(" ")}]`;

export const SITE_COPY = {
  searchTitle: placeholder("A1"),
  companyTitle: (name: string) => placeholder("A2", name),
  searchDescription: placeholder("A3"),
  companyDescription: (name: string) => placeholder("A4", name),
  wordmark: placeholder("A5"),
  mainSiteLink: placeholder("A6"),
  skipToContent: placeholder("A7"),
  disclaimer: placeholder("A8"),
  dataCoverage: placeholder("A9"),
  privacyLink: placeholder("A10"),
  accessibilityLink: placeholder("A11"),
  codeLink: placeholder("A12"),
  opensOnSec: placeholder("A13"),
} as const;

export const SEARCH_COPY = {
  heading: placeholder("B1"),
  intro: placeholder("B2"),
  inputLabel: placeholder("B3"),
  inputPlaceholder: placeholder("B4"),
  hint: placeholder("B5"),
  resultCount: (shown: number, total: number) => placeholder("B6", shown, total),
  noMatch: placeholder("B7"),
  changedFigures: (count: number) => placeholder("B8", count),
  noChanges: placeholder("B9"),
  formerNamesPrefix: placeholder("B10"),
  cikPrefix: placeholder("B11"),
  loading: placeholder("B13"),
  loadFailed: placeholder("B14"),
  needsJavaScript: placeholder("B15"),
} as const;

export const COMPANY_COPY = {
  cikPrefix: placeholder("C1"),
  formerNamesPrefix: placeholder("C2"),
  summary: (changed: number, quirks: number) => placeholder("C3", changed, quirks),
  changeNote: placeholder("C4"),
  secFilingsLink: placeholder("C5"),
  tableCaption: placeholder("C6"),
  columns: {
    figure: placeholder("C7 figure"),
    period: placeholder("C7 period"),
    originalValue: placeholder("C7 original value"),
    originalFiling: placeholder("C7 original filing"),
    newValue: placeholder("C7 new value"),
    newFiling: placeholder("C7 new filing"),
    change: placeholder("C7 change"),
  },
  filingLink: (form: string, date: string) => placeholder("C8", form, date),
  period: {
    instant: (date: string) => placeholder("C9 instant", date),
    quarter: (date: string) => placeholder("C9 quarter", date),
    year: (date: string) => placeholder("C9 year", date),
    quarters: (count: number, date: string) => placeholder("C9 quarters", count, date),
  },
  segmentPrefix: placeholder("C10"),
  coregistrantPrefix: placeholder("C11"),
  changeFromZero: placeholder("C12"),
  quirkLabel: placeholder("C13"),
  quirkExplanation: {
    zero_origin: placeholder("C14 zero_origin"),
    extreme_change: placeholder("C14 extreme_change"),
    sign_flip: placeholder("C14 sign_flip"),
    rescaled: placeholder("C14 rescaled"),
    hyperinflation: placeholder("C14 hyperinflation"),
    rounded_re_report: placeholder("C14 rounded_re_report"),
  } satisfies Record<QuirkClass, string>,
  showSteps: placeholder("C15"),
  stepsHeading: placeholder("C16"),
  backToSearch: placeholder("C20"),
} as const;

export const NOT_FOUND_COPY = {
  heading: placeholder("E1"),
  text: placeholder("E2"),
  backToSearch: placeholder("E3"),
} as const;
