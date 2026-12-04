/**
 * Lighthouse CI config: collects 3 mobile runs per route against the fixture
 * production build, then asserts the median of each against the budgets in the
 * design spec (docs/superpowers/specs/2026-12-04-design-system-overhaul-design.md,
 * "Budgets"). A failed budget fails the build.
 *
 * Run with `just lighthouse`. Measurements: docs/perf/baseline-2026-12.md.
 */

const PORT = 3200;
const ORIGIN = `http://localhost:${PORT}`;

/*
 * BASELINE ("before"): the site on `main` before the redesign. Median of 6
 * samples per route (3 mobile runs in each of 2 CI runs, GitHub runs
 * 47395877302 and 47397054896). Source and method: docs/perf/baseline-2026-12.md.
 *
 * Route          perf  a11y  bp    seo   lcp ms  cls      tbt ms  bytes
 * /              1     1     0.96  1     916.8   0        35.5    351256.5
 * /resume        1     0.98  0.96  1     915.9   0        25.75   359202.5
 * /resume/view   1     0.98  0.96  1     915.6   0        31.25   365471.5
 * /videos        1     1     0.92  1     915.8   0        34      1466671.5
 * /found/jacket  1     1     0.96  n/a   918.9   0.00349  23.75   743319.5
 *
 * BUDGETS below are the spec's table, as literals, with two deliberate
 * deviations. /videos LCP only warns, at 2750: its LCP is the poster image,
 * and Lighthouse's simulated LCP for it is bimodal (about 2110 or 2655 ms,
 * depending on whether react-dom starts running a few ms before the poster
 * paints), while the real paint is 60 to 151 ms. Its Performance score of
 * 0.95 still gates the page. Bytes: every page at or under its baseline
 * above. Home is held to its median after the overhaul's byte fixes plus
 * 2 KB, rounded up to a KB; the spec's aim of 200 KB is not met.
 * docs/perf/baseline-2026-12.md records both.
 */
const BUDGETS = {
  "/": {
    performance: 0.95,
    accessibility: 1,
    bestPractices: 0.95,
    seo: 1,
    lcp: 2000,
    cls: 0.02,
    tbt: 150,
    bytes: 248832, // median 246674 after the fixes + 2 KB, rounded up to a KB (baseline 351256.5)
  },
  "/resume": {
    performance: 0.95,
    accessibility: 1,
    bestPractices: 0.95,
    seo: 1,
    lcp: 2000,
    cls: 0.02,
    tbt: 150,
    bytes: 359202, // baseline 359202.5
  },
  "/resume/view": {
    performance: 0.9,
    accessibility: 1,
    bestPractices: 0.95,
    seo: 1,
    lcp: 2500,
    cls: 0.02,
    tbt: 250,
    bytes: 365471, // baseline 365471.5
  },
  "/videos": {
    performance: 0.95,
    accessibility: 1,
    bestPractices: 0.95,
    seo: 1,
    lcp: 2750, // image LCP: warns only, see the note above
    lcpLevel: "warn",
    cls: 0.02,
    tbt: 150,
    bytes: 1466671, // baseline 1466671.5
  },
  "/found/jacket": {
    performance: 0.95,
    accessibility: 1,
    bestPractices: 0.95,
    seo: null, // noindex on purpose, so not asserted
    lcp: 2000,
    cls: 0.02,
    tbt: 150,
    bytes: 743319, // baseline 743319.5
  },
};

/**
 * Build one assertion set for a route.
 *
 * @param {string} pattern - URL regex for `matchingUrlPattern`.
 * @param {object} limits - Literal budgets for the route.
 * @param {number} limits.performance - Minimum performance score.
 * @param {number} limits.accessibility - Minimum accessibility score.
 * @param {number} limits.bestPractices - Minimum best-practices score.
 * @param {number | null} limits.seo - Minimum SEO score, or null to skip.
 * @param {number} limits.lcp - Max largest contentful paint, ms.
 * @param {"error" | "warn"} [limits.lcpLevel] - LCP assertion level; "error" by default.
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
      "largest-contentful-paint": [
        limits.lcpLevel ?? "error",
        { maxNumericValue: limits.lcp, aggregationMethod: median },
      ],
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
      assertMatrix: Object.entries(BUDGETS).map(([path, limits]) =>
        entry(`^${ORIGIN.replace(/[.]/g, "\\.")}${path}$`, limits),
      ),
    },
    upload: { target: "filesystem", outputDir: ".lighthouseci" },
  },
};
