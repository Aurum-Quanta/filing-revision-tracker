import { NOT_FOUND_COPY } from "@/lib/copy";
import { trackerHref } from "@/lib/paths";

export default function NotFound() {
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl text-ink-bright">{NOT_FOUND_COPY.heading}</h1>
      <p className="mt-6 leading-relaxed">{NOT_FOUND_COPY.text}</p>
      <a href={trackerHref("/")} className="mt-6 inline-block text-accent hover:text-accent-bright">
        {NOT_FOUND_COPY.backToSearch}
      </a>
    </div>
  );
}
