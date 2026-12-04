/**
 * Holds the layer-line runtime to its size budget: `lib/layer-lines/runtime.ts`
 * and everything it imports, minified and gzipped, at most 3072 bytes.
 *
 * Bundles with `bun build --minify --target=browser`, with
 * `process.env.NEXT_PUBLIC_E2E` defined as undefined, so the e2e probe drops
 * out as it does in a production build. Gzips at level 9. Prints the size;
 * exits 1 over budget.
 *
 * @example
 * // node scripts/check-lines-size.mjs
 * // layer lines: 3012 bytes gzipped (6150 minified), budget 3072
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const BUDGET = 3072;
const ENTRY = "lib/layer-lines/runtime.ts";

const dir = mkdtempSync(join(tmpdir(), "lines-size-"));
const out = join(dir, "runtime.js");
try {
  const build = spawnSync(
    "bun",
    [
      "build",
      ENTRY,
      "--minify",
      "--target=browser",
      "--define",
      "process.env.NEXT_PUBLIC_E2E=undefined",
      "--outfile",
      out,
    ],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  if (build.status !== 0) {
    console.error(`bun build ${ENTRY} failed`);
    process.exit(build.status ?? 1);
  }
  const code = readFileSync(out);
  if (code.includes("__lines")) {
    console.error("the e2e probe (window.__lines) is still in the bundle");
    process.exit(1);
  }
  const size = gzipSync(code, { level: 9 }).length;
  console.log(`layer lines: ${size} bytes gzipped (${code.length} minified), budget ${BUDGET}`);
  if (size > BUDGET) {
    console.error(`over budget by ${size - BUDGET} bytes`);
    process.exit(1);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
