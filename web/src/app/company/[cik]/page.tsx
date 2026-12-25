import type { Metadata } from "next";
import { RevisionTable } from "@/components/RevisionTable";
import { COMPANY_COPY, SITE_COPY } from "@/lib/copy";
import { companyCiks, readCompany } from "@/lib/data";
import { METHOD_HREF, trackerHref } from "@/lib/paths";
import { companyFilingsUrl } from "@/lib/sec";

// Only companies with an exported file have a page; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return companyCiks().map((cik) => ({ cik }));
}

export async function generateMetadata(props: PageProps<"/company/[cik]">): Promise<Metadata> {
  const { name } = readCompany((await props.params).cik);
  return {
    title: SITE_COPY.companyTitle(name),
    description: SITE_COPY.companyDescription(name),
  };
}

export default async function CompanyPage(props: PageProps<"/company/[cik]">) {
  const company = readCompany((await props.params).cik);
  const withQuirk = company.revisionList.filter((revision) => revision.quirks.length).length;
  return (
    <>
      <a href={trackerHref("/")} className="text-sm text-accent hover:text-accent-bright">
        {COMPANY_COPY.backToSearch}
      </a>
      <h1 className="mt-6 font-display text-3xl md:text-4xl text-ink-bright leading-tight">
        {company.name}
      </h1>
      <p className="mt-3 text-sm text-ink-soft">
        {COMPANY_COPY.cikPrefix} {company.cik}
      </p>
      {company.formerNames.length > 0 && (
        <p className="mt-1 text-sm text-ink-soft">
          {COMPANY_COPY.formerNamesPrefix} {company.formerNames.join("; ")}
        </p>
      )}
      <p className="mt-6 max-w-3xl leading-relaxed">
        {COMPANY_COPY.summary(company.revisions, withQuirk)}
      </p>
      <p className="mt-3 max-w-3xl text-ink-soft leading-relaxed">{COMPANY_COPY.changeNote}</p>
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <a href={companyFilingsUrl(company.cik)} rel="noreferrer" className="text-accent hover:text-accent-bright">
          {COMPANY_COPY.secFilingsLink}
          <span className="sr-only"> {SITE_COPY.opensOnSec}</span>
        </a>
        <a href={METHOD_HREF} className="text-accent hover:text-accent-bright">
          {SITE_COPY.methodLink}
        </a>
      </p>
      <RevisionTable cik={company.cik} revisions={company.revisionList} />
    </>
  );
}
