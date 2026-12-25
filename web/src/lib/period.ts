import { COMPANY_COPY } from "./copy";
import { formatDate, keepOnOneLine } from "./format";

// The SEC's qtrs: 0 is a point in time (balance sheet), otherwise a duration
// in quarters.
const INSTANT = 0;
const ONE_QUARTER = 1;
const FULL_YEAR = 4;

export function describePeriod(quarters: number, periodEnd: string): string {
  // The date stays whole when a narrow column wraps the wording before it.
  const date = keepOnOneLine(formatDate(periodEnd));
  const wording = COMPANY_COPY.period;
  if (quarters === INSTANT) return wording.instant(date);
  if (quarters === ONE_QUARTER) return wording.quarter(date);
  if (quarters === FULL_YEAR) return wording.year(date);
  return wording.quarters(quarters, date);
}
