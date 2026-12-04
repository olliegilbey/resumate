import { defineConfig } from "@playwright/test";

const PORT = 3100;
const ORIGIN = `http://localhost:${PORT}`;

/**
 * Playwright runs against a production build of the site that serves the
 * fictional fixture resume. `scripts/e2e/serve.mjs` builds and starts it.
 *
 * `reuseExistingServer` is always false: a second run must rebuild rather
 * than test whatever already holds the port.
 */
export default defineConfig({
  testDir: "e2e",
  // Only under AXE_RECORD=1: clears stale axe parts first, then (teardown) merges the axe part files into the known list.
  globalSetup: "./e2e/support/axe-clear.ts",
  globalTeardown: "./e2e/support/axe-merge.ts",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: ORIGIN,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "phone",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 664 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: "desktop",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `node scripts/e2e/serve.mjs --port ${PORT}`,
    url: ORIGIN,
    timeout: 240_000,
    reuseExistingServer: false,
  },
});
