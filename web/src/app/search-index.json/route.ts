import { readSearchIndexText } from "@/lib/data";

// Written to out/search-index.json at build time; the search box loads it.
export const dynamic = "force-static";

export function GET() {
  return new Response(readSearchIndexText(), {
    headers: { "Content-Type": "application/json" },
  });
}
