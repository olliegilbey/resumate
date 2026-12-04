#!/usr/bin/env node
/**
 * `just visual` — capture pages in a real browser, so UI work is judged by eye.
 *
 * Starts an isolated dev server with free fixtures, opens each target at a
 * phone and a desktop viewport, and writes PNGs plus an HTML contact sheet to
 * `.visual/`. With `--base <ref>` it captures that ref too, from a temporary
 * checkout, and pairs every picture as before/after.
 *
 * Two pictures per state: `fold` is what shows before any scrolling, `full` is
 * the whole page. Read both. A page can look fine in full and still open on a
 * screen of padding.
 *
 * Usage:
 *   just visual found                      # a scenario (scripts/visual/scenarios.mjs)
 *   just visual /videos /resume            # plain paths
 *   just visual found --base origin/main   # before/after pairs
 *   just visual found --dark --only mobile
 *   just visual /found --url http://localhost:3002   # reuse a running server
 */

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

import { resolveTargets } from "./scenarios.mjs";
import { checkoutBase, startServer } from "./server.mjs";

/** Viewports captured. The phone height leaves room for Safari's toolbars. */
const VIEWPORTS = {
  mobile: { width: 390, height: 664, isMobile: true, hasTouch: true },
  desktop: { width: 1280, height: 800, isMobile: false, hasTouch: false },
};

/** How long a scenario's `ready` step may take before the capture is flagged. */
const READY_TIMEOUT_MS = 15_000;

/** Hides Next's dev-mode badge so it never covers the page under review. */
const HIDE_DEV_BADGE = "nextjs-portal { display: none !important; }";

/** Launch Playwright's Chromium, falling back to an installed Chrome. */
async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch {
    try {
      return await chromium.launch({ channel: "chrome" });
    } catch {
      throw new Error("No browser to capture with. Run: bunx playwright install chromium");
    }
  }
}

/**
 * Capture one state at one viewport and colour scheme.
 *
 * @returns {Promise<{ files: string[], notes: string[] }>} Written files and anything worth flagging.
 */
async function captureState(browser, origin, dir, state, viewportName, scheme) {
  const context = await browser.newContext({
    viewport: VIEWPORTS[viewportName],
    isMobile: VIEWPORTS[viewportName].isMobile,
    hasTouch: VIEWPORTS[viewportName].hasTouch,
    deviceScaleFactor: 2,
    colorScheme: scheme,
    // Freezes spinners and transitions, so two runs give the same picture.
    reducedMotion: "reduce",
  });
  context.setDefaultTimeout(READY_TIMEOUT_MS);
  const page = await context.newPage();
  const notes = [];
  // A state that stubs the network produces console errors on purpose.
  if (!state.prepare) {
    page.on("console", (message) => {
      if (message.type() === "error") notes.push(`console: ${message.text().slice(0, 160)}`);
    });
  }

  try {
    await state.prepare?.(page);
    const open = () => page.goto(origin + state.path, { waitUntil: "domcontentloaded" });
    const first = await open();
    // A cold dev server can 500 once while it fetches fonts; one retry settles it.
    const response = first && first.status() >= 500 ? await open() : first;
    if (response && response.status() >= 400) notes.push(`HTTP ${response.status()}`);
    try {
      await (state.ready ? state.ready(page) : page.waitForLoadState("networkidle"));
    } catch {
      notes.push("did not reach this state (captured anyway)");
    }
    await page.addStyleTag({ content: HIDE_DEV_BADGE });
    await page.evaluate(() => document.fonts.ready);

    const stem = `${state.target}-${state.state}-${viewportName}-${scheme}`;
    const files = [];
    for (const [kind, fullPage] of [
      ["fold", false],
      ["full", true],
    ]) {
      const file = path.join(dir, `${stem}-${kind}.png`);
      await page.screenshot({ path: file, fullPage });
      files.push(file);
    }
    return { files, notes };
  } finally {
    await context.close();
  }
}

/** Capture every state in the matrix against one running server. */
async function captureSide(browser, origin, dir, states, viewports, schemes) {
  mkdirSync(dir, { recursive: true });
  const results = [];
  for (const state of states) {
    for (const viewportName of viewports) {
      for (const scheme of schemes) {
        const result = await captureState(browser, origin, dir, state, viewportName, scheme);
        results.push(result);
        const flag = result.notes.length ? `  ⚠ ${result.notes.join("; ")}` : "";
        for (const file of result.files)
          console.log(`  ${path.relative(process.cwd(), file)}${flag}`);
      }
    }
  }
  return results.flatMap((result) => result.files.map((file) => path.basename(file)));
}

/** Write an HTML contact sheet: one row per picture, base beside head when both exist. */
function writeContactSheet(outDir, names, baseRef) {
  const figure = (side, name) =>
    `<figure><figcaption>${side}</figcaption><img src="${side}/${name}" loading="lazy"></figure>`;
  const rows = names
    .map((name) => {
      const sides = baseRef ? figure("base", name) + figure("head", name) : figure("head", name);
      return `<section><h2>${name.replace(/\.png$/, "")}</h2><div class="pair">${sides}</div></section>`;
    })
    .join("\n");
  const title = baseRef ? `Visual check: ${baseRef} (base) vs working tree (head)` : "Visual check";
  const html = `<!doctype html><meta charset="utf-8"><title>${title}</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 24px; background: #f4f4f5; color: #18181b; }
  h2 { font-size: 13px; font-weight: 600; margin: 28px 0 8px; }
  .pair { display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
  figure { margin: 0; }
  figcaption { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #71717a; margin-bottom: 4px; }
  img { max-width: min(46vw, 640px); max-height: 90vh; border: 1px solid #d4d4d8; border-radius: 6px; background: #fff; }
</style>
<h1>${title}</h1>
${rows}`;
  writeFileSync(path.join(outDir, "index.html"), html);
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      base: { type: "string" },
      url: { type: "string" },
      out: { type: "string", default: ".visual" },
      only: { type: "string" },
      dark: { type: "boolean", default: false },
    },
  });
  if (positionals.length === 0) {
    throw new Error(
      "Name a scenario or a path, e.g. `just visual found` or `just visual /videos`.",
    );
  }
  if (values.only && !VIEWPORTS[values.only]) {
    throw new Error(`--only takes ${Object.keys(VIEWPORTS).join(" or ")}.`);
  }
  if (values.base && values.url) throw new Error("--base starts its own servers; drop --url.");

  const states = resolveTargets(positionals);
  const viewports = values.only ? [values.only] : Object.keys(VIEWPORTS);
  const schemes = values.dark ? ["light", "dark"] : ["light"];
  const outDir = path.resolve(values.out);
  rmSync(outDir, { recursive: true, force: true });

  const browser = await launchBrowser();
  const cleanups = [() => browser.close()];
  try {
    if (values.base) {
      console.log(`base (${values.base}):`);
      const base = checkoutBase(values.base);
      cleanups.push(base.remove);
      const baseServer = await startServer(base.root);
      cleanups.push(baseServer.stop);
      await captureSide(
        browser,
        baseServer.origin,
        path.join(outDir, "base"),
        states,
        viewports,
        schemes,
      );
      baseServer.stop();
    }

    console.log("head (working tree):");
    const origin =
      values.url ??
      (await startServer(process.cwd()).then((server) => {
        cleanups.push(server.stop);
        return server.origin;
      }));
    const names = await captureSide(
      browser,
      origin,
      path.join(outDir, "head"),
      states,
      viewports,
      schemes,
    );

    writeContactSheet(outDir, names, values.base);
    console.log(
      `\ncontact sheet: ${path.relative(process.cwd(), path.join(outDir, "index.html"))}`,
    );
  } finally {
    for (const cleanup of cleanups.reverse()) await cleanup();
  }
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
