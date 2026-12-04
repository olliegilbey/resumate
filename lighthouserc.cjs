/**
 * Lighthouse CI config: collects 3 mobile runs per route against the fixture
 * production build, then asserts the median of each against the recorded
 * baseline (docs/perf/baseline-2026-12.md).
 *
 * Run with `just lighthouse`.
 *
 * To re-baseline, edit the BASELINE table and the LIMITS literals under it.
 */

const PORT = 3200;
const ORIGIN = `http://localhost:${PORT}`;

/*
 * BASELINE: median of 6 samples per route (3 mobile runs in each of 2 CI runs,
 * GitHub runs 47395877302 and 47397054896). Source and method:
 * docs/perf/baseline-2026-12.md. To redo it, see .github/workflows/CLAUDE.md,
 * "Re-baselining Lighthouse".
 *
 * Route          perf  a11y  bp    seo   lcp ms  cls      tbt ms  bytes
 * /              1     1     0.96  1     916.8   0        35.5    351256.5
 * /resume        1     0.98  0.96  1     915.9   0        25.75   359202.5
 * /resume/view   1     0.98  0.96  1     915.6   0        31.25   365471.5
 * /videos        1     1     0.92  1     915.8   0        34      1466671.5
 * /found/jacket  1     1     0.96  n/a   918.9   0.00349  23.75   743319.5
 *
 * Limits below are those numbers plus tolerance, written as literals:
 * perf -0.05, a11y -0.02, bp -0.02, seo exact, lcp x1.25 (rounded up),
 * cls +0.02, tbt x1.5 + 50 (rounded up), bytes x1.1 (rounded up).
 */
const LIMITS = {
  "/": {
    performance: 0.95, // baseline 1 - 0.05
    accessibility: 0.98, // baseline 1 - 0.02
    bestPractices: 0.94, // baseline 0.96 - 0.02
    seo: 1, // baseline 1
    lcp: 1147, // baseline 916.8 x 1.25
    cls: 0.02, // baseline 0 + 0.02
    tbt: 104, // baseline 35.5 x 1.5 + 50
    bytes: 386383, // baseline 351256.5 x 1.1
  },
  "/resume": {
    performance: 0.95, // baseline 1 - 0.05
    accessibility: 0.96, // baseline 0.98 - 0.02
    bestPractices: 0.94, // baseline 0.96 - 0.02
    seo: 1, // baseline 1
    lcp: 1145, // baseline 915.9 x 1.25
    cls: 0.02, // baseline 0 + 0.02
    tbt: 89, // baseline 25.75 x 1.5 + 50
    bytes: 395123, // baseline 359202.5 x 1.1
  },
  "/resume/view": {
    performance: 0.95, // baseline 1 - 0.05
    accessibility: 0.96, // baseline 0.98 - 0.02
    bestPractices: 0.94, // baseline 0.96 - 0.02
    seo: 1, // baseline 1
    lcp: 1145, // baseline 915.6 x 1.25
    cls: 0.02, // baseline 0 + 0.02
    tbt: 97, // baseline 31.25 x 1.5 + 50
    bytes: 402019, // baseline 365471.5 x 1.1
  },
  "/videos": {
    performance: 0.95, // baseline 1 - 0.05
    accessibility: 0.98, // baseline 1 - 0.02
    bestPractices: 0.9, // baseline 0.92 - 0.02
    seo: 1, // baseline 1
    lcp: 1145, // baseline 915.8 x 1.25
    cls: 0.02, // baseline 0 + 0.02
    tbt: 101, // baseline 34 x 1.5 + 50
    bytes: 1613339, // baseline 1466671.5 x 1.1
  },
  "/found/jacket": {
    performance: 0.95, // baseline 1 - 0.05
    accessibility: 0.98, // baseline 1 - 0.02
    bestPractices: 0.94, // baseline 0.96 - 0.02
    seo: null, // noindex on purpose, so not asserted
    lcp: 1149, // baseline 918.9 x 1.25
    cls: 0.0235, // baseline 0.00349 + 0.02
    tbt: 86, // baseline 23.75 x 1.5 + 50
    bytes: 817652, // baseline 743319.5 x 1.1
  },
};

/**
 * Build one assertion set for a route.
 *
 * @param {string} pattern - URL regex for `matchingUrlPattern`.
 * @param {object} limits - Literal limits for the route.
 * @param {number} limits.performance - Minimum performance score.
 * @param {number} limits.accessibility - Minimum accessibility score.
 * @param {number} limits.bestPractices - Minimum best-practices score.
 * @param {number | null} limits.seo - Minimum SEO score, or null to skip.
 * @param {number} limits.lcp - Max largest contentful paint, ms.
 * @param {number} limits.cls - Max cumulative layout shift.
 * @param {number} limits.tbt - Max total blocking time, ms.
 * @param {number} limits.bytes - Max total byte weight.
 * @returns {object} One `assertMatrix` entry.
 * @example
 * entry("^http://localhost:3200/$", { performance: 0.9, ... });
 */
function entry(pattern, limits) {
  const median = "median";
  const min = (minScore) => ["error", { minScore, aggregationMethod: median }];
  const max = (maxNumericValue) => ["error", { maxNumericValue, aggregationMethod: median }];
  return {
    matchingUrlPattern: pattern,
    assertions: {
      "categories:performance": min(limits.performance),
      "categories:accessibility": min(limits.accessibility),
      "categories:best-practices": min(limits.bestPractices),
      ...(limits.seo === null ? {} : { "categories:seo": min(limits.seo) }),
      "largest-contentful-paint": max(limits.lcp),
      "cumulative-layout-shift": max(limits.cls),
      "total-blocking-time": max(limits.tbt),
      "total-byte-weight": max(limits.bytes),
    },
  };
}

module.exports = {
  ci: {
    collect: {
      startServerCommand: `node scripts/e2e/lighthouse-serve.mjs --port ${PORT}`,
      // `next start` prints "Ready in <ms>" when it accepts requests.
      startServerReadyPattern: "Ready in",
      startServerReadyTimeout: 240000,
      url: ["/", "/resume", "/resume/view", "/videos", "/found/jacket"].map((p) => ORIGIN + p),
      numberOfRuns: 3,
      settings: { preset: undefined, chromeFlags: "--headless=new --no-sandbox" },
    },
    assert: {
      assertMatrix: Object.entries(LIMITS).map(([path, limits]) =>
        entry(`^${ORIGIN.replace(/[.]/g, "\\.")}${path}$`, limits),
      ),
    },
    upload: { target: "filesystem", outputDir: ".lighthouseci" },
  },
};
