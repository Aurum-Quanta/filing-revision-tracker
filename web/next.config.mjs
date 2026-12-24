// Served at aurumquanta.com/tracker by its own Cloudflare Worker, as static files.
const BASE_PATH = "/tracker";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath: BASE_PATH,
  // /tracker/company/320193/ is written as company/320193/index.html.
  trailingSlash: true,
  // Client code needs the prefix for fetch(), which basePath does not rewrite.
  env: { TRACKER_BASE_PATH: BASE_PATH },
};

export default nextConfig;
