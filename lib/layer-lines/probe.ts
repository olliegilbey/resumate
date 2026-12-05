/**
 * The end-to-end probe for the layer lines: `window.__lines`.
 *
 * Only builds with `NEXT_PUBLIC_E2E` set install it. The runtime calls
 * {@link installProbe} behind that check, so production bundles drop this
 * module (`scripts/check-lines-size.mjs` measures without it).
 *
 * The worker holds the canvases, so every method returns a promise, and
 * pixels are read by asking the worker.
 */
/* eslint-disable functional/no-let, functional/immutable-data -- counters and a window global, by design */
import type { FromWorker, ReadMsg, ReadReply } from "./protocol";

/**
 * Frame times since the last `stats()` call, in ms. `meanMs` and `maxMs` are
 * the main thread's script time per frame (the budget); `worker…` is the
 * worker's drawing time per frame (recorded, not gated).
 *
 * @example
 * const s: LinesStats = { frames: 90, meanMs: 0.3, maxMs: 1.2, workerMeanMs: 4.1, workerMaxMs: 9.8 };
 */
export interface LinesStats {
  frames: number;
  meanMs: number;
  maxMs: number;
  workerMeanMs: number;
  workerMaxMs: number;
}

/**
 * What the probe offers a Playwright test.
 *
 * @example
 * await page.evaluate(() => window.__lines!.freeze(12_000));
 * const { meanMs } = await page.evaluate(() => window.__lines!.stats());
 */
export interface LinesProbe {
  /**
   * Draw every frame at `ms` (milliseconds of line time); `null` lets time run
   * again. Redraws every placed canvas; resolves once the worker has drawn it.
   */
  freeze(ms: number | null): Promise<void>;
  /** Frame counts and times since the last call; see {@link LinesStats}. Resets the counts. */
  stats(): Promise<LinesStats>;
  /** How many px of `el`'s bottom edge, at its horizontal centre, lie under paper or ink of a canvas in front of it. */
  inkOver(el: Element): Promise<number>;
  /**
   * A canvas's pixels, in device px of its backing store: `w` or `h` 0 reads
   * to the edge. `null` if the canvas holds none.
   */
  read(
    cv: HTMLCanvasElement,
    x: number,
    y: number,
    w: number,
    h: number,
  ): Promise<ImageData | null>;
  /** The summed backing-store area of every line canvas, in device px. */
  area(): Promise<number>;
  /** The pixel density the canvases are drawn at now: the device's, at most 2, lower on a slow screen. */
  dpr(): number;
}

declare global {
  interface Window {
    /** Set only in builds with `NEXT_PUBLIC_E2E`. See {@link LinesProbe}. */
    __lines?: LinesProbe;
  }
}

/**
 * What the probe needs from the runtime.
 *
 * @example
 * const hooks: ProbeHooks = { freeze, worker, id: (cv) => ids.get(cv), dpr: () => 2 };
 */
export interface ProbeHooks {
  /** Pins the runtime's clock, asks for a redraw, and resolves once it is drawn. */
  freeze(ms: number | null): Promise<void>;
  /** The worker that holds the canvases. */
  worker: Worker;
  /** The id a canvas was handed to the worker under. */
  id(cv: HTMLCanvasElement): number | undefined;
  /** The pixel density the canvases are drawn at now. */
  dpr(): number;
}

let queries = 0;

/**
 * Set `window.__lines` for the run on `root`.
 *
 * @param root The `.lines-root` the runtime draws in.
 * @param hooks See {@link ProbeHooks}.
 * @returns A recorder the runtime calls once a frame is drawn, with the main
 *   thread's and the worker's script time for it, in ms.
 * @example
 * const record = installProbe(root, { freeze, worker, id: (cv) => ids.get(cv), dpr: () => 2 });
 * record(0.4, 3.9);
 */
export function installProbe(
  root: HTMLElement,
  hooks: ProbeHooks,
): (main: number, worker: number) => void {
  let frames = 0,
    sum = 0,
    max = 0,
    wsum = 0,
    wmax = 0;
  /** Ask the worker for a read; resolves with its answer. */
  const ask = (r: ReadMsg["r"]) =>
    new Promise<ReadReply>((done) => {
      const q = ++queries,
        on = ({ data }: MessageEvent<FromWorker>) => {
          if ("q" in data && data.q == q) {
            hooks.worker.removeEventListener("message", on);
            done(data);
          }
        };
      hooks.worker.addEventListener("message", on);
      hooks.worker.postMessage({ q, r } satisfies ReadMsg);
    });
  const read = async (cv: HTMLCanvasElement, x: number, y: number, w: number, h: number) => {
    const id = hooks.id(cv);
    return id == null ? null : (await ask([id, x, y, w, h])).d;
  };
  window.__lines = {
    freeze: hooks.freeze,
    async stats() {
      const n = frames || 1,
        s = { frames, meanMs: sum / n, maxMs: max, workerMeanMs: wsum / n, workerMaxMs: wmax };
      frames = sum = max = wsum = wmax = 0;
      return s;
    },
    inkOver: (el) => inkOver(root, el, read, hooks.dpr()),
    read,
    area: async () => (await ask(null)).a,
    dpr: hooks.dpr,
  };
  return (main, worker) => {
    frames++;
    sum += main;
    max = Math.max(max, main);
    wsum += worker;
    wmax = Math.max(wmax, worker);
  };
}

/**
 * Rows of `el`, counted up from its bottom edge at its horizontal centre, that
 * a front canvas covers. A canvas is in front if it belongs to a later ply,
 * unless the element's card is lifted (`z-index` above 0, as keyboard focus
 * does), when none is.
 */
async function inkOver(
  root: HTMLElement,
  el: Element,
  read: LinesProbe["read"],
  dpr: number,
): Promise<number> {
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
    if (!c.height) continue;
    const px = Math.floor((x - c.left) * dpr),
      col = px < 0 ? null : await read(cv, px, 0, 1, 0);
    if (!col) continue;
    for (let i = 0; i < rows; i++) {
      // the middle of row i, counted down from the element's top, in canvas pixels
      const py = Math.floor((r.top + i + 0.5 - c.top) * dpr);
      if (py >= 0 && py < col.height && col.data[py * 4 + 3]) covered[i] = 1;
    }
  }
  let n = 0;
  while (n < rows && covered[rows - 1 - n]) n++;
  return n;
}
