/**
 * Serves the fixture build for Lighthouse CI, with each request from a fresh IP.
 *
 * Usage: `node scripts/e2e/lighthouse-serve.mjs --port 3200`
 *
 * `proxy.ts` allows 30 requests a minute per IP, and one Lighthouse run of one
 * page makes more than ten. Three runs of a page would see a 429. So this
 * script starts `serve.mjs` on the next port up and listens on the given port
 * as a thin front. Each request it forwards carries a random private
 * `x-real-ip`, so no address ever reaches the limit. `proxy.ts`
 * reads `x-real-ip` in every environment (after `x-vercel-forwarded-for`),
 * so this front is only safe because it runs under Lighthouse alone. The
 * deployed site never goes through it.
 *
 * The build leaves out the e2e probe (`--no-probe`), so Lighthouse measures
 * the bytes that ship.
 *
 * Next's "Ready in" line passes through on stdout, which is what
 * `startServerReadyPattern` in `lighthouserc.cjs` waits for. The front
 * listens first, but nothing calls it until that line appears.
 *
 * @example
 * // node scripts/e2e/lighthouse-serve.mjs --port 3200
 */

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { request, createServer } from "node:http";

const flag = process.argv.indexOf("--port");
const port = flag === -1 ? undefined : Number(process.argv[flag + 1]);
if (!port) {
  console.error("Usage: node scripts/e2e/lighthouse-serve.mjs --port <n>");
  process.exit(2);
}
const upstreamPort = port + 1;

/**
 * Pick a random private address. Thirty hits on one address in a minute is
 * out of reach for a run of a few hundred requests.
 *
 * @returns {string} A dotted address in 10.0.0.0/8.
 * @example
 * randomAddress(); // "10.17.203.9"
 */
function randomAddress() {
  const [a, b, c] = randomBytes(3);
  return `10.${a}.${b}.${c}`;
}

const upstream = spawn(
  "node",
  // No e2e probe: Lighthouse measures the bytes that ship.
  [new URL("./serve.mjs", import.meta.url).pathname, "--port", String(upstreamPort), "--no-probe"],
  { stdio: "inherit" },
);

const front = createServer((req, res) => {
  const forwarded = request(
    {
      host: "localhost",
      port: upstreamPort,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, "x-real-ip": randomAddress() },
    },
    (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    },
  );
  forwarded.on("error", () => {
    // Headers may already be out if the upstream died mid-body; a second
    // writeHead would throw. Cut the connection instead.
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(502);
    res.end();
  });
  req.pipe(forwarded);
});
front.on("error", (error) => {
  console.error(`lighthouse-serve: cannot listen on port ${port}: ${error.message}`);
  upstream.kill("SIGTERM");
  process.exit(1);
});
front.listen(port);

/** Stop both servers. */
const stop = (signal) => {
  front.close();
  upstream.kill(signal);
};
process.on("SIGTERM", () => stop("SIGTERM"));
process.on("SIGINT", () => stop("SIGINT"));
upstream.on("exit", (code, signal) => process.exit(code ?? (signal ? 0 : 1)));
