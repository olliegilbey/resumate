import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expectedParts, KNOWN_FILE, PARTS_DIR, RECORDING } from "./axe";

/**
 * Lay the known list out the way prettier keeps it: one line per key, the id
 * array inline, a trailing newline.
 *
 * @example
 * formatKnown({ "/ day": ["a", "b"] }); // '{\n  "/ day": ["a", "b"]\n}\n'
 */
export function formatKnown(known: Record<string, string[]>): string {
  const keys = Object.keys(known);
  if (keys.length === 0) return "{}\n";
  const lines = keys.map(
    (key) =>
      `  ${JSON.stringify(key)}: [${(known[key] ?? []).map((id) => JSON.stringify(id)).join(", ")}]`,
  );
  return `{\n${lines.join(",\n")}\n}\n`;
}

/**
 * Playwright `globalTeardown`: in record mode, merge the part files into the
 * known list, then remove the parts. All or nothing.
 *
 * A record run must leave every expected part (see `expectedParts`). If any is
 * missing (a narrowed `--project` or `--grep`, or a test that failed) this
 * throws, naming the missing parts, and leaves the known file untouched. Keys
 * and ids are sorted, so the file is the same from run to run. Does nothing
 * unless `AXE_RECORD=1`.
 *
 * @example
 * // playwright.config.ts: globalTeardown: "./e2e/support/axe-merge.ts"
 */
export default function mergeAxeParts(): void {
  if (!RECORDING) return;
  const present = new Set(existsSync(PARTS_DIR) ? readdirSync(PARTS_DIR) : []);
  const missing = expectedParts().filter((name) => !present.has(name));
  if (missing.length > 0) {
    throw new Error(
      `AXE_RECORD: refusing to write ${KNOWN_FILE}. ${missing.length} expected part(s) missing ` +
        `(a narrowed run or a failed test?):\n  ${missing.join("\n  ")}`,
    );
  }
  const fresh = new Map<string, Set<string>>();
  for (const name of present) {
    const { key, ids } = JSON.parse(readFileSync(join(PARTS_DIR, name), "utf8")) as {
      key: string;
      ids: string[];
    };
    const set = fresh.get(key) ?? new Set<string>();
    ids.forEach((id) => set.add(id));
    fresh.set(key, set);
  }
  const merged = Object.fromEntries(
    [...fresh.entries()]
      .filter(([, ids]) => ids.size > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, ids]) => [key, [...ids].sort()] as const),
  );
  writeFileSync(KNOWN_FILE, formatKnown(merged));
  rmSync(PARTS_DIR, { recursive: true, force: true });
}
