import type { Metadata } from "next";
import { METHOD_COPY, SITE_COPY, type MethodSection } from "@/lib/copy";
import { CODE_URL } from "@/lib/links";

export const metadata: Metadata = { title: METHOD_COPY.title };

function Section({ section }: { section: MethodSection }) {
  return (
    <>
      <p className="mt-6 leading-relaxed">
        <strong className="text-ink-bright">{section.lead}</strong>
        {section.text && ` ${section.text}`}
        {section.codeLink && (
          <>
            {" "}
            <a href={CODE_URL} className="text-accent hover:text-accent-bright">
              {SITE_COPY.codeLink}
            </a>
          </>
        )}
      </p>
      {section.list && (
        <ul className="mt-3 list-disc pl-6 space-y-2 leading-relaxed">
          {section.list.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {section.after && <p className="mt-3 leading-relaxed">{section.after}</p>}
    </>
  );
}

export default function MethodPage() {
  return (
    <article className="max-w-3xl">
      <h1 className="font-display text-4xl md:text-5xl text-ink-bright leading-tight">
        {METHOD_COPY.heading}
      </h1>
      {METHOD_COPY.sections.map((section) => (
        <Section key={section.lead} section={section} />
      ))}
    </article>
  );
}
