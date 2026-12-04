import { createHash } from "node:crypto";
import { test as base } from "@playwright/test";

/**
 * Derive a private-range IPv4 address from a test id, so each test is its own
 * visitor to the site's per-IP rate limit.
 *
 * @param testId - Playwright's stable id for the test.
 * @param retry - The retry number, so a retry is a new visitor and not the same one.
 * @returns A dotted address in 10.0.0.0/8.
 *
 * @example
 * addressFor("abc123"); // "10.x.y.z", the same every time for the same id and retry
 */
export function addressFor(testId: string, retry = 0): string {
  const [a, b, c] = createHash("sha256").update(`${testId}:${retry}`).digest();
  return `10.${a}.${b}.${c}`;
}

/**
 * Playwright's `test`, with one change: every test sends its own `x-real-ip`.
 *
 * `proxy.ts` allows 30 requests a minute per IP and, with no proxy in front,
 * files every local request under one address. A full suite would trip it and
 * see "Too Many Requests". `proxy.ts` reads `x-real-ip` in every environment
 * (after `x-vercel-forwarded-for`), which is why a test can set it. The
 * deployed site never sees these requests.
 *
 * @example
 * import { expect, test } from "./support/test";
 */
export const test = base.extend({
  context: async ({ context, baseURL }, provide, testInfo) => {
    const origin = new URL(baseURL ?? "http://localhost:3100").origin;
    const address = addressFor(testInfo.testId, testInfo.retry);
    // Only the site's own origin: a custom header on a third-party request fails its CORS preflight.
    await context.route(`${origin}/**`, (route) =>
      route.continue({ headers: { ...route.request().headers(), "x-real-ip": address } }),
    );
    await provide(context);
  },
});

export { expect } from "@playwright/test";
