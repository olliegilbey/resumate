import { rmSync } from "node:fs";
import { PARTS_DIR, RECORDING } from "./axe";

/**
 * Playwright `globalSetup`: at the start of a record run, delete any parts an
 * earlier run left behind, so none can leak into this run's merge.
 *
 * @example
 * // playwright.config.ts: globalSetup: "./e2e/support/axe-clear.ts"
 */
export default function clearAxeParts(): void {
  if (RECORDING) rmSync(PARTS_DIR, { recursive: true, force: true });
}
