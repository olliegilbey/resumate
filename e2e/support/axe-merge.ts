import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { KNOWN_FILE, PARTS_DIR, RECORDING, type KnownViolations } from "./axe";

/**
 * Playwright `globalTeardown`: in record mode, merge every part file into the
 * known list, then remove the parts.
 *
 * Keys and ids are sorted, and the two projects share each key, so the file is
 * the same from run to run. A key with no part in this run keeps its old value.
 * Does nothing unless `AXE_RECORD=1`.
 *
 * @example
 * // playwright.config.ts: globalTeardown: "./e2e/support/axe-merge.ts"
 */
export default function mergeAxeParts(): void {
  if (!RECORDING || !existsSync(PARTS_DIR)) return;
  const parts = [...readdirSync(PARTS_DIR)]
    .sort()
    .map(
      (name) =>
        JSON.parse(readFileSync(join(PARTS_DIR, name), "utf8")) as { key: string; ids: string[] },
    );
  const fresh = new Map<string, Set<string>>();
  for (const { key, ids } of parts) {
    const set = fresh.get(key) ?? new Set<string>();
    ids.forEach((id) => set.add(id));
    fresh.set(key, set);
  }
  const previous = existsSync(KNOWN_FILE)
    ? (JSON.parse(readFileSync(KNOWN_FILE, "utf8")) as KnownViolations)
    : {};
  const merged = Object.fromEntries(
    [...new Set([...Object.keys(previous), ...fresh.keys()])]
      .sort()
      .map((key) => [key, [...(fresh.get(key) ?? previous[key] ?? [])].sort()] as const)
      .filter(([, ids]) => ids.length > 0),
  );
  writeFileSync(KNOWN_FILE, `${JSON.stringify(merged, null, 2)}\n`);
  rmSync(PARTS_DIR, { recursive: true, force: true });
}
