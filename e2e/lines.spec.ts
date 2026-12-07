/* eslint-disable functional/no-let, functional/immutable-data -- pixel counts and probes mutate by design */
import type { Page } from "@playwright/test";
import { ROUTES } from "./support/routes";
import { expect, test } from "./support/test";

/**
 * The layer lines on `/dev/lines` (40 cards, about 20 screens long), then on
 * every real route.
 *
 * Desktop project only; each test sets its own viewport. The build carries
 * the `window.__lines` probe (`NEXT_PUBLIC_E2E`, from `PROBE_ENV` in
 * `scripts/e2e/env.mjs`). The canvases belong to the worker, so the probe's
 * methods are async, and pixels are read through `window.__lines.read`.
 */

/**
 * Pages the 4x CPU timing check scrolls: the long test page, and the longest
 * real page (the explorer, every bullet shown).
 */
const PERF_PATHS = ["/dev/lines", "/resume/view"];

const SCREENS = [
  { width: 390, height: 664 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop" && testInfo.project.name !== "perf",
    "desktop and perf projects only; viewports are set per test",
  );
});

/** Open a lines page at a size and wait until the runtime has drawn ink. */
async function open(page: Page, size: { width: number; height: number }, path = "/dev/lines") {
  await page.setViewportSize(size);
  await page.goto(path);
  await expect(page.locator("main.lines-on")).toHaveCount(1);
  await expect.poll(() => pixels(page, { top: 0, bottom: size.height })).toBeGreaterThan(0);
}

/** The no-ink-above-the-title check: canvas pixels above the `h1`'s top. */
async function skyPixels(page: Page) {
  const top = await page
    .getByRole("heading", { level: 1 })
    .evaluate((h) => h.getBoundingClientRect().top);
  return pixels(page, { top: -1e6, bottom: top });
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
    async ({ top, bottom, inkOnly }) => {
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
        if (!r.height || b <= t) continue;
        const sy = window.__lines!.dpr(),
          y0 = Math.floor((t - r.top) * sy),
          y1 = Math.ceil((b - r.top) * sy);
        if (y1 <= y0) continue;
        const px = await window.__lines!.read(cv, 0, y0, 0, y1 - y0);
        if (!px) continue;
        const d = px.data;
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

/** The summed backing-store area of every line canvas, in device pixels, as the worker holds them. */
const canvasArea = (page: Page) => page.evaluate(() => window.__lines!.area());

/** Scroll to the very bottom of the document. */
const toBottom = (page: Page) =>
  page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

for (const size of SCREENS) {
  test.describe(`at ${size.width}px`, () => {
    test("draws ink, and none above the title", async ({ page }) => {
      await open(page, size);
      expect(await skyPixels(page)).toBe(0);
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

    // Tagged @perf: only the serial `perf` project runs it (playwright.config.ts), so no other test competes for the CPU.
    for (const path of PERF_PATHS) {
      test(
        `scrolling ${path} at 4x CPU slowdown keeps the frame budget`,
        { tag: "@perf" },
        async ({ page }) => {
          await open(page, size, path);
          const cdp = await page.context().newCDPSession(page);
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
          await page.evaluate(() => {
            const w = window as unknown as { __long: number[] };
            w.__long = [];
            new PerformanceObserver((list) => {
              for (const e of list.getEntries()) w.__long.push(e.duration);
            }).observe({ type: "longtask" });
            return window.__lines!.stats();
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
          const { long, stats } = await page.evaluate(async () => ({
            long: (window as unknown as { __long: number[] }).__long,
            stats: await window.__lines!.stats(),
          }));
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
          const area = await canvasArea(page);
          process.stdout.write(
            `lines-perf ${path} ${size.width}x${size.height} frames=${stats.frames} meanMs=${stats.meanMs.toFixed(2)} maxMs=${stats.maxMs.toFixed(2)} workerMeanMs=${stats.workerMeanMs.toFixed(2)} workerMaxMs=${stats.workerMaxMs.toFixed(2)} longtasks=${JSON.stringify(long.map(Math.round))} area=${area}\n`,
          );
          // The gate is the main thread's time a frame; the worker's is recorded, not gated.
          expect(stats.frames).toBeGreaterThan(10);
          expect(long.filter((d) => d > 50)).toEqual([]);
          expect(stats.meanMs).toBeLessThanOrEqual(4);
        },
      );
    }

    test("a canvas moves to a new window without a jump", async ({ page }) => {
      // Card 3 is about four screens tall, so its canvas moves its window as the page scrolls.
      await open(page, size, "/dev/lines?tall=1");
      // Scroll down 8px at a time, the clock frozen, until a canvas moves while
      // it covers a strip near the top of the screen. The strip, at a fixed
      // page y, must read the same just before and just after the move.
      const result = await page.evaluate(async () => {
        const root = document.querySelector(".lines-root") as HTMLElement;
        const cvs = [...document.querySelectorAll<HTMLCanvasElement>("canvas.ply-lines")];
        const vh = innerHeight,
          W = innerWidth,
          hgt = Math.round(vh * 0.15);
        const scratch = (width: number, height: number) =>
          Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", {
            willReadFrequently: true,
          })!;
        const pageTop = (el: Element) =>
          el.getBoundingClientRect().top - root.getBoundingClientRect().top;
        /** Each canvas's window, page y and height; null when it shows none. */
        const windows = () =>
          cvs.map((cv) => {
            const h = cv.getBoundingClientRect().height;
            return h ? [pageTop(cv), h] : null;
          });
        /** Every canvas's pixels in the strip at page y `y`, layered in page order (device pixel ratio 1). */
        const strip = async (y: number) => {
          const g = scratch(W, hgt);
          for (const cv of cvs) {
            const r = cv.getBoundingClientRect(),
              top = pageTop(cv),
              t = Math.max(y, top),
              b = Math.min(y + hgt, top + r.height);
            if (!r.height || b <= t) continue;
            const px = await window.__lines!.read(cv, 0, Math.round(t - top), 0, Math.round(b - t));
            if (!px) continue;
            const tmp = scratch(px.width, px.height);
            tmp.putImageData(px, 0, 0);
            g.drawImage(tmp.canvas, r.left, t - y);
          }
          return g.getImageData(0, 0, W, hgt).data;
        };
        const holds = (w: number[] | null, y: number) =>
          !!w && w[0]! <= y && w[0]! + w[1]! >= y + hgt;
        // Start where card 3 fills the screen.
        const tall = document.querySelectorAll(".ply")[3]!;
        let st = Math.round(pageTop(tall));
        scrollTo(0, st);
        await window.__lines!.freeze(5000);
        let before = windows();
        for (let i = 0; i < 600; i++) {
          // Near the top of the screen lines have settled, so scrolling does not move them.
          const y = st + 8 + Math.round(vh * 0.1),
            a = await strip(y);
          st += 8;
          scrollTo(0, st);
          await window.__lines!.freeze(5000);
          const after = windows(),
            k = after.findIndex(
              (w, j) => holds(w, y) && holds(before[j]!, y) && w![0] !== before[j]![0],
            );
          if (k >= 0) {
            const b = await strip(y);
            let differ = 0,
              ink = 0;
            for (let p = 0; p < a.length; p += 4) {
              if (a[p + 3]) ink++;
              const d = Math.max(
                Math.abs(a[p]! - b[p]!),
                Math.abs(a[p + 1]! - b[p + 1]!),
                Math.abs(a[p + 2]! - b[p + 2]!),
                Math.abs(a[p + 3]! - b[p + 3]!),
              );
              if (d > 24) differ++;
            }
            return { moved: true, from: before[k], to: after[k], differ, ink, total: a.length / 4 };
          }
          before = after;
        }
        return { moved: false, differ: 0, ink: 0, total: 0 };
      });
      process.stdout.write(`lines-move ${size.width}x${size.height} ${JSON.stringify(result)}\n`);
      expect(result.moved, "a canvas moved while covering the strip").toBe(true);
      expect(result.ink, "the strip holds pixels").toBeGreaterThan(0);
      expect(result.differ / result.total, JSON.stringify(result)).toBeLessThan(0.005);
    });

    test("reduced motion holds one still frame", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, size);
      await settle(page);
      const capture = () =>
        page.evaluate(async () => {
          const cv = [...document.querySelectorAll<HTMLCanvasElement>("canvas.ply-lines")].find(
            (c) => {
              const r = c.getBoundingClientRect();
              return r.height > 0 && r.bottom > 0 && r.top < innerHeight;
            },
          );
          const px = cv && (await window.__lines!.read(cv, 0, 0, 0, 0));
          if (!px) return "";
          // A hash of every pixel: equal frames give equal hashes.
          let h = 0;
          for (const v of px.data) h = (h * 31 + v) | 0;
          return `${px.width}x${px.height}:${h}`;
        });
      const first = await capture();
      // Equal pixels alone would only show that the worker drew still; no frame may be
      // drawn either. stats() resets its count, so the second call counts the wait.
      await page.evaluate(() => window.__lines!.stats());
      await page.waitForTimeout(500);
      expect((await page.evaluate(() => window.__lines!.stats())).frames).toBe(0);
      expect(first).not.toBe("");
      expect(await capture()).toBe(first);
    });

    test("clicks pass through the water and focus lifts the card", async ({ page }) => {
      await open(page, size);
      // Find a button and a moment when a crest covers its foot. Which card that is depends on
      // where the lines fall: a tall crest is held back from a card (WASH), so not every one is.
      const buttons = await page.getByRole("button", { name: /^Press \d+$/ }).all();
      let button = buttons[0]!,
        covered = -1;
      for (const b of buttons) {
        if (covered >= 0) break;
        button = b;
        await button.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await settle(page);
        for (let t = 0; t <= 60_000 && covered < 0; t += 1000) {
          const over = await button.evaluate(async (el, ms) => {
            await window.__lines!.freeze(ms);
            return window.__lines!.inkOver(el);
          }, t);
          if (over >= 3) covered = t;
        }
      }
      expect(
        covered,
        "a crest covers at least 3px of some button within 60s",
      ).toBeGreaterThanOrEqual(0);

      const box = (await button.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height - 2);
      await expect(button).toHaveAttribute("data-presses", "1");

      // Focus can lift the card only if its ply makes no stacking context: then
      // the card's z-index (`.card:has(:focus-visible)`) stacks it above the later plies' canvases.
      const ply = await button.evaluate((b) => {
        const s = getComputedStyle(b.closest(".ply")!);
        return { isolation: s.isolation, zIndex: s.zIndex, transform: s.transform };
      });
      expect(ply).toEqual({ isolation: "auto", zIndex: "auto", transform: "none" });

      // Back off by one and Tab in, so the focus is keyboard focus.
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      expect(await button.evaluate((b) => b.matches(":focus-visible"))).toBe(true);
      // inkOver answers 0 for a card with z-index above 0, so this checks that the
      // `.card:has(:focus-visible) { z-index: 1 }` rule applied, not a pixel read.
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

// The other timing checks run at 1x. On a 2x screen the cost is canvas pixels,
// not script: the explorer's lines ran at under 10 frames a second at 1920px.
test.describe("on a 2x screen, at 1920px", () => {
  test.use({ deviceScaleFactor: 2, viewport: { width: 1920, height: 1080 } });

  test(
    "the explorer's lines keep at least 15 frames a second while scrolling",
    { tag: "@perf" },
    async ({ page }) => {
      await page.goto("/resume/view");
      await expect(page.locator("main.lines-on")).toHaveCount(1);
      // Let the density settle: it steps down after six slow frames in a row.
      await page.waitForTimeout(3000);
      await page.evaluate(() => window.__lines!.stats());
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
      const stats = await page.evaluate(() => window.__lines!.stats());
      process.stdout.write(
        `lines-perf /resume/view 1920x1080@2 frames=${stats.frames} workerMeanMs=${stats.workerMeanMs.toFixed(2)}\n`,
      );
      expect(stats.frames).toBeGreaterThanOrEqual(45);
    },
  );
});

test.describe("every route, at 1280px", () => {
  const size = { width: 1280, height: 800 };

  for (const route of ROUTES) {
    test(`${route} draws ink, and none above the title`, async ({ page }) => {
      // open() waits for main.lines-on and ink on the first screen.
      await open(page, size, route);
      expect(await skyPixels(page)).toBe(0);
    });
  }

  test("a page reached by a nav link draws its lines", async ({ page }) => {
    await open(page, size, "/");
    await page
      .getByRole("navigation")
      .getByRole("link", { name: /experience/i })
      .click();
    await expect(page).toHaveURL(/\/resume\/view$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Experience");
    await expect(page.locator("main.lines-on")).toHaveCount(1);
    await expect.poll(() => pixels(page, { top: 0, bottom: size.height }, true)).toBeGreaterThan(0);
    expect(await skyPixels(page)).toBe(0);
  });
});

test.describe("a card that grows, at 1280px", () => {
  test("the lines below it hold still: no frame differs from both before and after", async ({
    page,
  }) => {
    await open(page, { width: 1280, height: 800 }, "/resume");
    await page.evaluate(() => window.__lines!.freeze(5000));
    // Record every frame the screen shows while the form switches to the taller job description.
    const cdp = await page.context().newCDPSession(page);
    const shots: string[] = [];
    cdp.on("Page.screencastFrame", (f) => {
      shots.push(f.data);
      void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
    await page.waitForTimeout(400);
    const from = shots.length - 1;
    await page.getByRole("radio", { name: "Job description" }).click();
    await page.waitForTimeout(1000);
    await cdp.send("Page.stopScreencast");
    // In each frame, which rows of two strips hold ink: one in the left margin (no card there), and
    // one inside the form card, whose new foot a stale canvas once covered. Decoded in a blank
    // page: the site's content security policy refuses to fetch a data URL.
    const blank = await page.context().newPage();
    for (const sx of [20, 650]) {
      const rows = await blank.evaluate(
        async ({ frames, sx }) => {
          const out: string[] = [];
          for (const d of frames) {
            const img = await createImageBitmap(
              await (await fetch(`data:image/png;base64,${d}`)).blob(),
            );
            const g = new OffscreenCanvas(img.width, img.height).getContext("2d")!;
            g.drawImage(img, 0, 0);
            const px = g.getImageData(sx, 0, 8, img.height).data;
            let col = "";
            for (let y = 0; y < img.height; y++) {
              let ink = 0;
              for (let x = 0; x < 8; x++)
                if (px[(y * 8 + x) * 4 + 2]! - px[(y * 8 + x) * 4]! > 40) ink = 1;
              col += ink;
            }
            out.push(col);
          }
          return out;
        },
        { frames: shots.slice(from), sx },
      );
      const diff = (a: string, b: string) => [...a].filter((c, i) => c !== b[i]).length;
      const before = rows[0]!,
        after = rows.at(-1)!;
      // A flash: a frame unlike both ends. Lines once rode down with the cards for a frame (105
      // rows in the margin), and once covered the card's new foot.
      const worst = Math.max(...rows.map((r) => Math.min(diff(r, before), diff(r, after))));
      // In the card a covered foot shows as a few rows of ink (4 before the cut): allow edge noise only.
      expect(worst, `strip at x=${sx}`).toBeLessThanOrEqual(sx == 20 ? 20 : 2);
      // In the margin the lines belong to the page: the card's growth does not move them.
      if (sx == 20) expect(diff(before, after)).toBeLessThanOrEqual(5);
    }
  });
});

test.describe("the explorer's search, at 1280px", () => {
  const size = { width: 1280, height: 800 };

  test("a card a search mounts is measured, and no stale canvas paints over it", async ({
    page,
  }) => {
    await open(page, size, "/resume/view");
    // The filter column, sticky, holds the page's height: mounting cards does not resize it.
    const search = page.getByPlaceholder(/search/i);
    await search.fill("mergedz");
    await expect(page.getByText("No results found")).toBeVisible();
    await settle(page);
    // Back to "merged": one bullet, at Quillon.
    await search.press("Backspace");
    const cards = page.locator("main article.card");
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText("Quillon");
    // The card's last child holds its lowest ink; crests may cover 5px of it (data-over).
    const foot = cards.locator(":scope > :last-child");
    for (const ms of [0, 7_000, 13_000]) {
      const over = await foot.evaluate(async (el, t) => {
        await window.__lines!.freeze(t);
        return window.__lines!.inkOver(el);
      }, ms);
      expect(over, `line time ${ms}ms`).toBeLessThanOrEqual(5);
    }
  });
});

test.describe("the home page's route rows", () => {
  for (const size of [
    { width: 390, height: 664 },
    { width: 1280, height: 800 },
  ])
    test(`the card says its ink ends where the last row's text does, at ${size.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.goto("/");
      // How far the last title's line box runs below the ink bottom the card declares
      // (`data-ink`), which is where the lines are held back from.
      const below = await page.getByRole("link", { name: /Nalu/ }).evaluate((row) => {
        const card = row.closest<HTMLElement>(".card")!,
          c = getComputedStyle(card),
          ink =
            card.getBoundingClientRect().bottom -
            parseFloat(c.paddingBottom) -
            parseFloat(c.borderBottomWidth) -
            Number(card.dataset.ink);
        return row.firstElementChild!.getBoundingClientRect().bottom - ink;
      });
      // An 18px title on a 1.3 line leaves under 6px below its baseline. More than that, and the
      // card has told the lines they may rest on the words.
      expect(below).toBeGreaterThanOrEqual(0);
      expect(below).toBeLessThanOrEqual(6);
    });
});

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
