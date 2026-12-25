// Stages a finished build for the Worker. Workers serve the assets folder from
// the site root, and the tracker lives under /tracker, so out/ is copied to
// dist/tracker/. The response headers (cloudflare/_headers) go at the root of
// dist/, where Workers read them; they are applied, never served.
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const WEB_DIR = path.join(import.meta.dirname, "..");
const OUT_DIR = path.join(WEB_DIR, "out");
const ASSETS_DIR = path.join(WEB_DIR, "dist");
const BASE_PATH = "tracker";
const HEADERS_FILE = path.join(WEB_DIR, "cloudflare", "_headers");

if (!existsSync(path.join(OUT_DIR, "index.html"))) {
  throw new Error("out/ has no build: run npm run build first");
}
rmSync(ASSETS_DIR, { recursive: true, force: true });
mkdirSync(ASSETS_DIR);
cpSync(OUT_DIR, path.join(ASSETS_DIR, BASE_PATH), { recursive: true });
copyFileSync(HEADERS_FILE, path.join(ASSETS_DIR, "_headers"));
console.log(`Staged out/ as dist/${BASE_PATH}/ with dist/_headers`);
