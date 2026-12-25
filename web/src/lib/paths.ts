// Tracker pages are linked with plain anchors, so each visit is a full page
// load. next/link would also need a navigation payload file per page, which
// would take 7,544 company pages past the hosting limit of 20,000 files.
const BASE_PATH = process.env.TRACKER_BASE_PATH ?? "";

export function trackerHref(path: string): string {
  return `${BASE_PATH}${path}`;
}

export function companyHref(cik: number): string {
  return trackerHref(`/company/${cik}/`);
}

export const METHOD_HREF = trackerHref("/method/");
