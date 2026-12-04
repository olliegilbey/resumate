/**
 * The end-to-end probe for the layer lines: `window.__lines`.
 *
 * Only builds with `NEXT_PUBLIC_E2E` set install it. The runtime calls
 * {@link installProbe} behind that check, so production bundles drop this
 * module (`scripts/check-lines-size.mjs` measures without it).
 */
/* eslint-disable functional/no-let, functional/immutable-data -- counters and a window global, by design */

/**
 * What the probe offers a Playwright test.
 *
 * @example
 * await page.evaluate(() => window.__lines!.freeze(12_000));
 * const { meanMs } = await page.evaluate(() => window.__lines!.stats());
 */
export interface LinesProbe {
  /** Draw every frame at `ms` (milliseconds of line time); `null` lets time run again. Draws one frame now. */
  freeze(ms: number | null): void;
  /** Frames drawn, and their mean and worst script time in ms, since the last call. Resets the counts. */
  stats(): { frames: number; meanMs: number; maxMs: number };
  /** How many px of `el`'s bottom edge, at its horizontal centre, lie under paper or ink of a canvas in front of it. */
  inkOver(el: Element): number;
}

declare global {
  interface Window {
    /** Set only in builds with `NEXT_PUBLIC_E2E`. See {@link LinesProbe}. */
    __lines?: LinesProbe;
  }
}

/**
 * Set `window.__lines` for the run on `root`.
 *
 * @param root The `.lines-root` the runtime draws in.
 * @param freeze Pins the runtime's clock and draws a frame.
 * @returns A recorder the runtime calls with each frame's script time, in ms.
 * @example
 * const record = installProbe(root, (ms) => { frozen = ms; frame(performance.now()); });
 * record(1.8);
 */
export function installProbe(
  root: HTMLElement,
  freeze: (ms: number | null) => void,
): (ms: number) => void {
  let frames = 0,
    sum = 0,
    max = 0;
  window.__lines = {
    freeze,
    stats() {
      const s = { frames, meanMs: frames ? sum / frames : 0, maxMs: max };
      frames = sum = max = 0;
      return s;
    },
    inkOver: (el) => inkOver(root, el),
  };
  return (ms) => {
    frames++;
    sum += ms;
    max = Math.max(max, ms);
  };
}

/**
 * Rows of `el`, counted up from its bottom edge at its horizontal centre, that
 * a front canvas covers. A canvas is in front if it belongs to a later ply,
 * unless the element's card is lifted (`z-index` above 0, as keyboard focus
 * does), when none is.
 */
function inkOver(root: HTMLElement, el: Element): number {
  const card = el.closest(".card"),
    own = el.closest(".ply")?.querySelector("canvas.ply-lines");
  if (!card || !own || Number(getComputedStyle(card).zIndex) > 0) return 0;
  const all = [...root.querySelectorAll<HTMLCanvasElement>("canvas.ply-lines")],
    r = el.getBoundingClientRect(),
    x = r.left + r.width / 2,
    rows = Math.round(r.height),
    covered = new Uint8Array(rows);
  for (const cv of all.slice(all.indexOf(own as HTMLCanvasElement) + 1)) {
    const c = cv.getBoundingClientRect();
    if (!cv.width || !cv.height || !c.height) continue;
    const sx = cv.width / c.width,
      sy = cv.height / c.height,
      px = Math.floor((x - c.left) * sx);
    if (px < 0 || px >= cv.width) continue;
    for (let i = 0; i < rows; i++) {
      // the middle of row i, counted down from the element's top, in canvas pixels
      const py = Math.floor((r.top + i + 0.5 - c.top) * sy);
      if (py < 0 || py >= cv.height) continue;
      const alpha = cv.getContext("2d")?.getImageData(px, py, 1, 1).data[3] ?? 0;
      if (alpha > 0) covered[i] = 1;
    }
  }
  let n = 0;
  while (n < rows && covered[rows - 1 - n]) n++;
  return n;
}
