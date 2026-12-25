// The approved copy states some figures in words: how many companies the
// tracker covers, its date window, and how many changes carry a quirk label.
// These checks fail if a new export no longer matches what the text says, so
// the text is reworded (with the founder) rather than left wrong.
import { METHOD_COPY, SEARCH_COPY, SITE_COPY } from "../src/lib/copy.ts";
import { formatDate, formatValue } from "../src/lib/format.ts";

const PERCENT = 100;
const count = (n) => formatValue(String(n));
const inWords = (isoDate, parts) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", { ...parts, timeZone: "UTC" });
const longDate = (isoDate) => inWords(isoDate, { day: "numeric", month: "long", year: "numeric" });
const monthAndYear = (isoDate) => inWords(isoDate, { month: "long", year: "numeric" });
const year = (isoDate) => isoDate.slice(0, 4);

const methodText = () =>
  METHOD_COPY.sections.map((section) => [section.text, ...(section.list ?? []), section.after].join(" ")).join(" ");

/** Each phrase the copy must contain, given the export's totals. */
export function expectedPhrases(manifest, withQuirk) {
  const { companies, revisions, filedFrom, filedTo } = manifest;
  const method = methodText();
  return [
    [SEARCH_COPY.intro, `${count(companies)} companies`],
    [SEARCH_COPY.intro, `from ${monthAndYear(filedFrom)} to ${monthAndYear(filedTo)}`],
    [SEARCH_COPY.noChanges, `from ${year(filedFrom)} to ${year(filedTo)}`],
    [SITE_COPY.dataCoverage, `dated ${formatDate(filedFrom)} to ${formatDate(filedTo)}`],
    [method, `About ${Math.round((withQuirk / revisions) * PERCENT)}% of changes`],
    [method, `(${count(withQuirk)} of ${count(revisions)})`],
    [method, `dated ${longDate(filedFrom)} to ${longDate(filedTo)}`],
    [method, `published after ${longDate(filedTo)}`],
  ];
}

/** Phrases the copy should contain but does not. */
export function copyFactProblems(manifest, withQuirk) {
  return expectedPhrases(manifest, withQuirk)
    .filter(([text, phrase]) => !text.includes(phrase))
    .map(([, phrase]) => `copy does not say "${phrase}"`);
}
