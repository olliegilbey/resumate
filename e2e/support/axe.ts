import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";

/** Day or night: the two colour modes every route is checked in. */
export type Mode = "day" | "night";

/** Known violations: `"<route> <mode>"` to the axe rule ids (or `focus-not-visible`) accepted today. */
export type KnownViolations = Record<string, string[]>;

/** True when the run records today's violations instead of asserting against them. */
export const RECORDING = process.env.AXE_RECORD === "1";

/** The committed list of violations the site has today. The overhaul empties it. */
export const KNOWN_FILE = join(process.cwd(), "e2e", "baseline", "axe-known.json");

/** Scratch directory (gitignored) where each recording test leaves its own part file. */
export const PARTS_DIR = join(process.cwd(), "test-results", "axe-parts");

/**
 * The key a route and mode share in the known list.
 *
 * @example
 * knownKey("/resume", "night"); // "/resume night"
 */
export function knownKey(route: string, mode: Mode): string {
  return `${route} ${mode}`;
}

/**
 * Read the committed known-violations list.
 *
 * @returns The list, or an empty one when the file is missing.
 *
 * @example
 * const known = loadKnown()["/ day"] ?? [];
 */
export function loadKnown(): KnownViolations {
  try {
    return JSON.parse(readFileSync(KNOWN_FILE, "utf8")) as KnownViolations;
  } catch {
    return {};
  }
}

/**
 * Leave one small JSON part for the merge step in `axe-merge.ts`.
 *
 * Every test writes its own file, so parallel workers and the two projects
 * never write the same path.
 *
 * @param label - A name unique to the test (project, kind, route, mode).
 * @param key - The known-list key the ids belong to.
 * @param ids - The rule ids found.
 *
 * @example
 * recordPart("phone-axe-/-day", "/ day", ["color-contrast"]);
 */
export function recordPart(label: string, key: string, ids: string[]): void {
  mkdirSync(PARTS_DIR, { recursive: true });
  const file = `${label.replace(/[^a-z0-9]+/gi, "_")}.json`;
  writeFileSync(join(PARTS_DIR, file), JSON.stringify({ key, ids }));
}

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

/** Third-party frames: not ours to fix, so axe skips them. */
export const THIRD_PARTY_FRAMES = [
  'iframe[src*="youtube-nocookie.com"]',
  'iframe[src*="challenges.cloudflare.com"]',
];
