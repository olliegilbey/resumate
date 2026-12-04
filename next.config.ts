import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Turbopack automatically respects .gitignore - no additional config needed
  // Rust build artifacts (target/) are excluded via .gitignore and tsconfig.json

  async rewrites() {
    return [
      {
        source: "/api/_lib/static/:path*",
        destination: "https://eu-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/api/_lib/:path*",
        destination: "https://eu.i.posthog.com/:path*",
      },
    ];
  },
  // A build with RESUME_DATA_FIXTURE=1 serves the synthetic resume, whatever is in data/.
  turbopack:
    process.env.RESUME_DATA_FIXTURE === "1"
      ? { resolveAlias: { "@/data/resume-data.json": "./e2e/fixtures/resume-data.json" } }
      : undefined,
  // This is required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
