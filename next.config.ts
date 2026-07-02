import type { NextConfig } from "next";

/**
 * Static export — works on Vercel, GitHub Pages, or any static host.
 * GITHUB_PAGES=true adds the repo subpath prefix for *.github.io hosting.
 */
const isGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  basePath: isGitHubPages ? "/portfolio" : "",
  assetPrefix: isGitHubPages ? "/portfolio/" : undefined,
};

export default nextConfig;
