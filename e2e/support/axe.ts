import type { Page } from "@playwright/test";

/**
 * Day or night: the two colour modes every route is checked in.
 *
 * @example
 * const mode: Mode = "night";
 */
export type Mode = "day" | "night";

/**
 * Wait until the page has stopped changing: load done, fonts ready, two frames painted.
 *
 * Without this, colour-contrast results flicker with the font swap.
 *
 * @param page - The page to settle.
 *
 * @example
 * await page.goto("/");
 * await settle(page);
 */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

/**
 * Third-party frames: not ours to fix, so axe skips them.
 *
 * @example
 * THIRD_PARTY_FRAMES.forEach((selector) => axe.exclude(selector));
 */
export const THIRD_PARTY_FRAMES = [
  'iframe[src*="youtube-nocookie.com"]',
  'iframe[src*="challenges.cloudflare.com"]',
];
