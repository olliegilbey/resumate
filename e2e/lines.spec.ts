/* eslint-disable functional/no-let, functional/immutable-data -- pixel counts and probes mutate by design */
import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";

/**
 * The layer lines on `/dev/lines`: 40 cards, about 20 screens long.
 *
 * Desktop project only; each test sets its own viewport. The build carries
 * the `window.__lines` probe (`NEXT_PUBLIC_E2E`, set by `scripts/e2e/env.mjs`).
 */

const SCREENS = [
  { width: 390, height: 664 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "desktop project only; viewports are set per test",
  );
});

/** Open a lines page at a size and wait until the runtime has drawn ink. */
async function open(page: Page, size: { width: number; height: number }, path = "/dev/lines") {
  await page.setViewportSize(size);
  await page.goto(path);
  await expect(page.locator("main.lines-on")).toHaveCount(1);
  await expect.poll(() => pixels(page, { top: 0, bottom: size.height })).toBeGreaterThan(0);
}

/** Let the 30fps loop draw a couple of frames. */
const settle = (page: Page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 120))));

/**
 * Count canvas pixels with alpha above 0 between two client-space y values.
 * With `inkOnly`, pixels the colour of the paper are not counted: what is
 * left is the lines' ink.
 */
function pixels(page: Page, band: { top: number; bottom: number }, inkOnly = false) {
  return page.evaluate(
    ({ top, bottom, inkOnly }) => {
      const root = document.querySelector(".lines-root") as HTMLElement;
      const probe = document.createElement("canvas").getContext("2d")!;
      probe.fillStyle = getComputedStyle(root).getPropertyValue("--paper");
      probe.fillRect(0, 0, 1, 1);
      const [pr, pg, pb] = probe.getImageData(0, 0, 1, 1).data;
      let n = 0;
      for (const cv of document.querySelectorAll<HTMLCanvasElement>("canvas.ply-lines")) {
        const r = cv.getBoundingClientRect();
        const t = Math.max(top, r.top),
          b = Math.min(bottom, r.bottom);
        if (!cv.width || !cv.height || b <= t) continue;
        const sy = cv.height / r.height,
          y0 = Math.floor((t - r.top) * sy),
          y1 = Math.min(cv.height, Math.ceil((b - r.top) * sy));
        if (y1 <= y0) continue;
        const d = cv.getContext("2d")!.getImageData(0, y0, cv.width, y1 - y0).data;
        for (let i = 0; i < d.length; i += 4) {
          if (!d[i + 3]) continue;
          const off = Math.abs(d[i]! - pr!) + Math.abs(d[i + 1]! - pg!) + Math.abs(d[i + 2]! - pb!);
          if (!inkOnly || off > 60) n++;
        }
      }
      return n;
    },
    { ...band, inkOnly },
  );
}

/** The summed backing-store area of every line canvas, in device pixels. */
const canvasArea = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLCanvasElement>("canvas.ply-lines")].reduce(
      (sum, cv) => sum + cv.width * cv.height,
      0,
    ),
  );

/** Scroll to the very bottom of the document. */
const toBottom = (page: Page) =>
  page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

for (const size of SCREENS) {
  test.describe(`at ${size.width}px`, () => {
    test("draws ink, and none above the title", async ({ page }) => {
      await open(page, size);
      const top = await page
        .getByRole("heading", { level: 1 })
        .evaluate((h) => h.getBoundingClientRect().top);
      expect(await pixels(page, { top: -1e6, bottom: top })).toBe(0);
    });

    test("the lines reach the end of the page", async ({ page }) => {
      for (const path of ["/dev/lines", "/dev/lines?short=1"]) {
        await open(page, size, path);
        await toBottom(page);
        await settle(page);
        const bottom = await page.locator("main").evaluate((m) => m.getBoundingClientRect().bottom);
        await expect
          .poll(() => pixels(page, { top: bottom - 40, bottom }, true), { message: path })
          .toBeGreaterThan(0);
      }
    });

    test("canvas memory stays within two screens a side at every scroll stop", async ({ page }) => {
      await open(page, size);
      const { max, budget } = await page.evaluate(() => ({
        max: document.documentElement.scrollHeight - innerHeight,
        budget: 2 * 2 * innerWidth * innerHeight * 4,
      }));
      for (let i = 0; i <= 20; i++) {
        await page.evaluate((y) => window.scrollTo(0, y), (max * i) / 20);
        await settle(page);
        expect(await canvasArea(page), `stop ${i}`).toBeLessThanOrEqual(budget);
      }
    });

    test("scrolling at 4x CPU slowdown keeps the frame budget", async ({ page }) => {
      await open(page, size);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.evaluate(() => {
        const w = window as unknown as { __long: number[] };
        w.__long = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) w.__long.push(e.duration);
        }).observe({ type: "longtask" });
        window.__lines!.stats();
      });
      // Scroll the whole page over three seconds, a step every animation frame.
      await page.evaluate(
        () =>
          new Promise<void>((done) => {
            const max = document.documentElement.scrollHeight - innerHeight;
            const t0 = performance.now();
            const step = (now: number) => {
              const p = Math.min(1, (now - t0) / 3000);
              window.scrollTo(0, p * max);
              if (p < 1) requestAnimationFrame(step);
              else done();
            };
            requestAnimationFrame(step);
          }),
      );
      const { long, stats } = await page.evaluate(() => ({
        long: (window as unknown as { __long: number[] }).__long,
        stats: window.__lines!.stats(),
      }));
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      const area = await canvasArea(page);
      process.stdout.write(
        `lines-perf ${size.width}x${size.height} frames=${stats.frames} meanMs=${stats.meanMs.toFixed(2)} maxMs=${stats.maxMs.toFixed(2)} longtasks=${JSON.stringify(long.map(Math.round))} area=${area}\n`,
      );
      expect(stats.frames).toBeGreaterThan(10);
      expect(long.filter((d) => d > 50)).toEqual([]);
      expect(stats.meanMs).toBeLessThanOrEqual(4);
    });

    test("reduced motion holds one still frame", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, size);
      await settle(page);
      const capture = () =>
        page.evaluate(() => {
          const cv = [...document.querySelectorAll<HTMLCanvasElement>("canvas.ply-lines")].find(
            (c) => {
              const r = c.getBoundingClientRect();
              return c.width > 0 && c.height > 0 && r.bottom > 0 && r.top < innerHeight;
            },
          );
          return cv?.toDataURL() ?? "";
        });
      const first = await capture();
      await page.waitForTimeout(500);
      expect(first).not.toBe("");
      expect(await capture()).toBe(first);
    });

    test("clicks pass through the water and focus lifts the card", async ({ page }) => {
      await open(page, size);
      const button = page.getByRole("button", { name: "Press 1", exact: true });
      await button.evaluate((b) => b.scrollIntoView({ block: "center" }));
      await settle(page);
      // Find a moment when a crest covers the button's foot.
      let covered = -1;
      for (let t = 0; t <= 60_000 && covered < 0; t += 1000) {
        const over = await button.evaluate((b, ms) => {
          window.__lines!.freeze(ms);
          return window.__lines!.inkOver(b);
        }, t);
        if (over >= 3) covered = t;
      }
      expect(
        covered,
        "a crest covers at least 3px of the button within 60s",
      ).toBeGreaterThanOrEqual(0);

      const box = (await button.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height - 2);
      await expect(button).toHaveAttribute("data-presses", "1");

      // Back off by one and Tab in, so the focus is keyboard focus.
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      expect(await button.evaluate((b) => b.matches(":focus-visible"))).toBe(true);
      expect(await button.evaluate((b) => window.__lines!.inkOver(b))).toBe(0);
      const outline = await button.evaluate((b) => {
        const s = getComputedStyle(b);
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThan(0);
    });
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows all 40 cards and no lines", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dev/lines");
    const cards = page.locator("main section.card");
    await expect(cards).toHaveCount(40);
    for (const card of await cards.all()) await expect(card).toBeVisible();
    await expect(page.locator("main.lines-on")).toHaveCount(0);
    for (const canvas of await page.locator("canvas.ply-lines").all()) {
      expect((await canvas.boundingBox())?.height ?? 0).toBe(0);
    }
  });
});
