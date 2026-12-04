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
  // Always defined, so the build inlines it: an unset NEXT_PUBLIC_ variable stays a
  // runtime lookup, and the e2e probe in lib/layer-lines would ship as dead code.
  env: { NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E ?? "" },
  // The /videos posters: YouTube thumbnails, resized and served from our origin.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" }],
  },
  // This is required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
