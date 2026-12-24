// Serves the static export from out/ under /tracker, as the Worker will in
// production: a folder URL serves its index.html, and anything missing gets
// 404.html with status 404. For local checks only.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const OUT_DIR = path.join(import.meta.dirname, "..", "out");
const BASE_PATH = "/tracker";
const DEFAULT_PORT = 4321;
const NOT_FOUND_PAGE = path.join(OUT_DIR, "404.html");
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function resolveFile(urlPath) {
  if (!urlPath.startsWith(`${BASE_PATH}/`)) return null;
  const relative = decodeURIComponent(urlPath.slice(BASE_PATH.length));
  const file = path.join(OUT_DIR, relative.endsWith("/") ? `${relative}index.html` : relative);
  if (!file.startsWith(OUT_DIR)) return null;
  return existsSync(file) && statSync(file).isFile() ? file : null;
}

function send(response, status, file) {
  const type = CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream";
  response.writeHead(status, { "Content-Type": type });
  createReadStream(file).pipe(response);
}

export function startServer(port = DEFAULT_PORT) {
  const server = createServer((request, response) => {
    const urlPath = new URL(request.url, "http://localhost").pathname;
    const file = resolveFile(urlPath);
    if (file) return send(response, 200, file);
    if (!urlPath.endsWith("/") && resolveFile(`${urlPath}/`)) {
      response.writeHead(307, { Location: `${urlPath}/` });
      return response.end();
    }
    send(response, 404, NOT_FOUND_PAGE);
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await startServer();
  console.log(`Serving out/ at http://localhost:${DEFAULT_PORT}${BASE_PATH}/`);
}
