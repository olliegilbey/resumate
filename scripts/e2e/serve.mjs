/**
 * Builds the site against the fictional fixture, then serves it for Playwright.
 *
 * Usage: `node scripts/e2e/serve.mjs --port 3100 [--no-probe]`
 *
 * The build carries the e2e probe (`PROBE_ENV`) unless `--no-probe` is
 * given, as Lighthouse gives it, so Lighthouse measures the shipped bytes.
 *
 * It always rebuilds, so a run never tests a stale `.next`. It calls
 * `next build` directly, not `bun run build`, so the `prebuild` gist fetch
 * never runs. Next's output goes straight to this process's stdout and
 * stderr. A failed build is retried once (Google Fonts can fail
 * transiently), then exits non-zero. SIGTERM and SIGINT stop Next.
 *
 * @example
 * // node scripts/e2e/serve.mjs --port 3100
 * // node scripts/e2e/serve.mjs --port 3201 --no-probe
 */

import { spawn, spawnSync } from "node:child_process";
import { FIXTURE_ENV, PROBE_ENV } from "./env.mjs";

const flag = process.argv.indexOf("--port");
const port = flag === -1 ? undefined : process.argv[flag + 1];
if (!port || !/^\d+$/.test(port)) {
  console.error("Usage: node scripts/e2e/serve.mjs --port <n>");
  process.exit(2);
}

const probe = process.argv.includes("--no-probe") ? {} : PROBE_ENV;
const env = { ...process.env, ...FIXTURE_ENV, ...probe, RESUME_DATA_FIXTURE: "1" };

/** Run `next build` once. */
const runBuild = () =>
  spawnSync("bunx", ["next", "build", "--turbopack"], { env, stdio: "inherit" });

let build = runBuild();
if (build.status !== 0) {
  // The build downloads Google Fonts, which can fail transiently. One retry.
  console.error("next build failed; retrying once (a Google Fonts download can fail transiently).");
  build = runBuild();
}
if (build.status !== 0) process.exit(build.status ?? 1);

const server = spawn("bunx", ["next", "start", "-p", port], { env, stdio: "inherit" });

/** Stop Next, then exit once it has gone. */
const stop = (signal) => {
  server.kill(signal);
};
process.on("SIGTERM", () => stop("SIGTERM"));
process.on("SIGINT", () => stop("SIGINT"));
server.on("exit", (code, signal) => process.exit(code ?? (signal ? 0 : 1)));
