import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SITE_COPY } from "@/lib/copy";
import { MAIN_SITE_URL } from "@/lib/links";
// Fonts are bundled with the site, so no request ever goes to a font provider.
import "@fontsource/jetbrains-mono/300.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(MAIN_SITE_URL),
  title: SITE_COPY.searchTitle,
  description: SITE_COPY.searchDescription,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <a
          href="#main"
          className="fixed top-0 left-0 z-[200] -translate-y-[calc(100%+4px)] focus:translate-y-0 transition-transform duration-200 bg-accent text-paper px-6 py-3 font-mono text-xs uppercase tracking-[0.15em] font-bold no-underline focus:outline-none"
        >
          {SITE_COPY.skipToContent}
        </a>
        <Header />
        <main id="main" tabIndex={-1} className="flex-1 outline-none px-gutter py-gutter-2">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
