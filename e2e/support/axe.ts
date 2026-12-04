import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { ROUTES } from "./routes";

/**
 * Day or night: the two colour modes every route is checked in.
 *
 * @example
 * const mode: Mode = "night";
 */
export type Mode = "day" | "night";

/**
 * Known violations: `"<route> <mode>"` to the axe rule ids (or `focus-not-visible`) accepted today.
 *
 * @example
 * const known: KnownViolations = { "/resume night": ["color-contrast"] };
 */
export type KnownViolations = Record<string, string[]>;

/**
 * True when the run records today's violations instead of asserting against them.
 *
 * @example
 * if (RECORDING) recordPart(project, key, ids);
 */
export const RECORDING = process.env.AXE_RECORD === "1";

/**
 * The committed list of violations the site has today. The overhaul empties it.
 *
 * @example
 * readFileSync(KNOWN_FILE, "utf8");
 */
export const KNOWN_FILE = join(process.cwd(), "e2e", "baseline", "axe-known.json");

/**
 * Scratch directory (gitignored) where each recording test leaves its own part file.
 *
 * @example
 * mkdirSync(PARTS_DIR, { recursive: true });
 */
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
 * The projects that run the axe scan; only `desktop` walks the keyboard.
 *
 * @example
 * AXE_PROJECTS.includes("phone"); // true
 */
export const AXE_PROJECTS = ["phone", "desktop"] as const;

/**
 * The file name of one test's part: unique per project, kind (`axe` or `focus`) and key.
 *
 * @example
 * partFile("phone", "axe", "/ day"); // "phone-axe-_day.json"
 */
export function partFile(project: string, kind: "axe" | "focus", key: string): string {
  return `${`${project}-${kind}-${key}`.replace(/[^a-z0-9]+/gi, "_")}.json`;
}

/**
 * Every part a complete record run must leave: an axe part per route, mode and
 * project, plus a keyboard part per route on desktop.
 *
 * @returns Sorted file names.
 *
 * @example
 * expectedParts().length; // 5 routes x 2 modes x 2 projects + 5 = 25
 */
export function expectedParts(): string[] {
  const modes: Mode[] = ["day", "night"];
  const axe = ROUTES.flatMap((route) =>
    modes.flatMap((mode) =>
      AXE_PROJECTS.map((project) => partFile(project, "axe", knownKey(route, mode))),
    ),
  );
  const focus = ROUTES.map((route) => partFile("desktop", "focus", knownKey(route, "day")));
  return [...axe, ...focus].sort();
}

/**
 * Leave one small JSON part for the merge step in `axe-merge.ts`.
 *
 * Every test writes its own file, so parallel workers and the two projects
 * never write the same path.
 *
 * @param project - The Playwright project name.
 * @param kind - `axe` for a scan, `focus` for the keyboard walk.
 * @param key - The known-list key the ids belong to.
 * @param ids - The rule ids found.
 *
 * @example
 * recordPart("phone", "axe", "/ day", ["color-contrast"]);
 */
export function recordPart(
  project: string,
  kind: "axe" | "focus",
  key: string,
  ids: string[],
): void {
  mkdirSync(PARTS_DIR, { recursive: true });
  writeFileSync(join(PARTS_DIR, partFile(project, kind, key)), JSON.stringify({ key, ids }));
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
