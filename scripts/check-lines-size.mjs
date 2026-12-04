/**
 * Holds the layer lines to their size budget. Two scripts ship: the
 * main-thread runtime (`lib/layer-lines/runtime.ts`) and its worker
 * (`lib/layer-lines/lines.worker.ts`, with the line maths and the brush).
 * Each, with everything it imports, minified and gzipped, is at most 3072
 * bytes. Prints both and their total; exits 1 if either is over budget.
 *
 * Bundles each with `bun build --minify --target=browser`, with
 * `process.env.NEXT_PUBLIC_E2E` defined as undefined, so the e2e probe drops
 * out as it does in a production build. Gzips at level 9.
 *
 * @example
 * // node scripts/check-lines-size.mjs
 * // layer lines, main: 1585 bytes gzipped (2883 minified), budget 3072
 * // layer lines, worker: 2552 bytes gzipped (4911 minified), budget 3072
 * // layer lines, total: 4137 bytes gzipped
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const BUDGET = 3072;
const ENTRIES = {
  main: "lib/layer-lines/runtime.ts",
  worker: "lib/layer-lines/lines.worker.ts",
};

/**
 * Bundle, check and measure one entry.
 *
 * @param {string} dir - Scratch directory for the bundle.
 * @param {string} name - "main" or "worker".
 * @param {string} entry - The entry module.
 * @returns {number} Its size, minified and gzipped.
 * @example
 * measure(dir, "main", "lib/layer-lines/runtime.ts"); // 1585
 */
function measure(dir, name, entry) {
  const out = join(dir, `${name}.js`);
  const build = spawnSync(
    "bun",
    [
      "build",
      entry,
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
    console.error(`bun build ${entry} failed`);
    process.exit(build.status ?? 1);
  }
  const code = readFileSync(out);
  // window.__lines is the probe on the main thread; getImageData is its reads in the worker.
  if (code.includes("__lines") || code.includes("getImageData")) {
    console.error(`${name}: the e2e probe is still in the bundle`);
    process.exit(1);
  }
  const size = gzipSync(code, { level: 9 }).length;
  console.log(
    `layer lines, ${name}: ${size} bytes gzipped (${code.length} minified), budget ${BUDGET}`,
  );
  if (size > BUDGET) console.error(`${name} is over budget by ${size - BUDGET} bytes`);
  return size;
}

const dir = mkdtempSync(join(tmpdir(), "lines-size-"));
try {
  const sizes = Object.entries(ENTRIES).map(([name, entry]) => measure(dir, name, entry));
  console.log(`layer lines, total: ${sizes.reduce((a, b) => a + b, 0)} bytes gzipped`);
  if (sizes.some((size) => size > BUDGET)) process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
