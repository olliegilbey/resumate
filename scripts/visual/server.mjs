/**
 * Starts and stops the dev servers that `just visual` captures.
 *
 * Every server gets free fixtures, so a capture never touches a real service
 * or real contact details:
 *
 * - Cloudflare's published always-pass Turnstile test keys.
 * - A fake phone number in the reserved 555-01xx range.
 * - The committed template resume data, when the real (gitignored) data file
 *   is absent — the same fallback CI uses.
 */

import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";

/** Environment for a capture server. Test values only; nothing here is secret. */
const FIXTURE_ENV = {
  // https://developers.cloudflare.com/turnstile/troubleshooting/testing/
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  CONTACT_PHONE: "+15550100123",
  CONTACT_EMAIL_PERSONAL: "visual-check@example.com",
  NEXT_TELEMETRY_DISABLED: "1",
};

/** Ask the OS for a free port, so captures never fight `just dev` for 3002. */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

/** Copy the template data into place when the real data file is missing. */
function ensureResumeData(root) {
  const data = path.join(root, "data", "resume-data.json");
  if (existsSync(data)) return;
  copyFileSync(path.join(root, "data", "resume-data-template.json"), data);
  console.log(`  using template resume data in ${path.relative(process.cwd(), root) || "."}`);
}

/** Poll until the server answers, or fail with the tail of its log. */
async function waitUntilUp(origin, child, log) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(origin, { headers: { "user-agent": "Mozilla/5.0" } });
      if (response.status < 500) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(
    `Dev server did not start in ${origin}.\n${log.join("").slice(-1500)}\n` +
      "If `just dev` is already running in this checkout, capture it with --url instead.",
  );
}

/**
 * Start `next dev` in a checkout with the fixture environment.
 *
 * @param {string} root - Checkout to serve.
 * @returns {Promise<{ origin: string, stop: () => void }>} The server's origin and a stop function.
 *
 * @example
 * const server = await startServer(process.cwd());
 * // ... capture against server.origin ...
 * server.stop();
 */
export async function startServer(root) {
  ensureResumeData(root);
  const port = await freePort();
  const origin = `http://localhost:${port}`;
  const log = [];

  // Own process group, so stop() takes Next's worker processes down with it.
  const child = spawn("bunx", ["next", "dev", "--turbopack", "-p", String(port)], {
    cwd: root,
    env: { ...process.env, ...FIXTURE_ENV },
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => log.push(String(chunk)));
  child.stderr.on("data", (chunk) => log.push(String(chunk)));

  const stop = () => {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      // Already gone.
    }
  };

  try {
    await waitUntilUp(origin, child, log);
  } catch (error) {
    stop();
    throw error;
  }
  return { origin, stop };
}

/**
 * Check out a base ref beside this worktree, ready to serve.
 *
 * The checkout sits next to the current one rather than in /tmp, so it shares
 * the same filesystem and package cache, and is removed after the run.
 *
 * @param {string} ref - Git ref to compare against, e.g. "origin/main".
 * @returns {{ root: string, remove: () => void }} The checkout path and a cleanup function.
 *
 * @example
 * const base = checkoutBase("origin/main");
 * // ... startServer(base.root), capture ...
 * base.remove();
 */
export function checkoutBase(ref) {
  const here = process.cwd();
  const root = path.join(path.dirname(here), `${path.basename(here)}-visual-base`);
  const git = (...args) => spawnSync("git", args, { cwd: here, encoding: "utf8" });

  git("worktree", "remove", "--force", root);
  const added = git("worktree", "add", "--detach", root, ref);
  if (added.status !== 0) throw new Error(`Could not check out ${ref}:\n${added.stderr}`);

  console.log(`  installing dependencies for ${ref}...`);
  const installed = spawnSync("bun", ["install"], { cwd: root, encoding: "utf8" });
  if (installed.status !== 0) {
    git("worktree", "remove", "--force", root);
    throw new Error(`bun install failed in the base checkout:\n${installed.stderr}`);
  }

  // Serve the same resume data on both sides, so the only difference is the code.
  const data = path.join(here, "data", "resume-data.json");
  if (existsSync(data)) copyFileSync(data, path.join(root, "data", "resume-data.json"));

  return { root, remove: () => git("worktree", "remove", "--force", root) };
}
