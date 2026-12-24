// Links to the SEC's own pages, so every figure can be checked at its source.

const EDGAR_ARCHIVES = "https://www.sec.gov/Archives/edgar/data";
const EDGAR_COMPANY_SEARCH = "https://www.sec.gov/cgi-bin/browse-edgar";

/** The filing's index page, which lists every document in the filing. */
export function filingUrl(cik: number, accession: string): string {
  const folder = accession.replaceAll("-", "");
  return `${EDGAR_ARCHIVES}/${cik}/${folder}/${accession}-index.htm`;
}

/** The company's list of filings. */
export function companyFilingsUrl(cik: number): string {
  return `${EDGAR_COMPANY_SEARCH}?action=getcompany&CIK=${cik}`;
}
