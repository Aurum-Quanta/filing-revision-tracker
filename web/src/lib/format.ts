// Display formats. These follow the recommendations for slots F1 to F4 and
// change here alone if the founder decides otherwise.

const MINUS_SIGN = "\u2212";
const NO_BREAK_SPACE = "\u00a0";
const PERCENT_DECIMALS = 1;
const PERCENT_PER_UNIT = 100;
const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g;

// Fixed rather than from Intl: locales abbreviate inconsistently ("June",
// "Sept"), and every date should have the same shape.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2023-02-03" -> "3 Feb 2023" */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** The same text joined by no-break spaces, so a line never splits it ("3 Feb 2023"). */
export function keepOnOneLine(text: string): string {
  return text.replaceAll(" ", NO_BREAK_SPACE);
}

/** An exact decimal string in full, grouped by thousands, with a true minus sign. */
export function formatValue(value: string): string {
  const negative = value.startsWith("-");
  const [whole, fraction] = (negative ? value.slice(1) : value).split(".");
  const grouped = whole.replace(THOUSANDS, ",");
  return `${negative ? MINUS_SIGN : ""}${grouped}${fraction ? `.${fraction}` : ""}`;
}

/** A signed fraction ("0.034859") as a signed percentage ("+3.5%"). */
export function formatPercent(relativeChange: string): string {
  const percent = (Number(relativeChange) * PERCENT_PER_UNIT).toFixed(PERCENT_DECIMALS);
  const sign = percent.startsWith("-") ? "" : "+";
  return `${sign}${formatValue(percent)}%`;
}
