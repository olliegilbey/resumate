/**
 * Which windows the layer-line worker must draw next: the main thread's choice
 * of where each ply's canvas sits, for one frame.
 *
 * Part of the main-thread runtime (`runtime.ts`), so it counts towards that
 * script's size budget.
 */
import type { Rect } from "./box";
import type { Job, Span } from "./protocol";

/**
 * One ply as the main thread sees it: its canvas, and where the canvas sits.
 *
 * @example
 * const ply: Ply = { cv, top: 300, x: 0, y: 250, h: 700, s: [250, 950] };
 */
export interface Ply {
  cv: HTMLCanvasElement;
  /** The ply's own top and left, page px from `.lines-root`. */
  top: number;
  x: number;
  /** What its lines need, from the worker; `undefined` until it answers. */
  s?: Span;
  /** Where the canvas sits now: top `y`, height `h`. `h` is 0 when it holds no pixels, -1 before it is placed. */
  y: number;
  h: number;
  /** The card above, cut out of the canvas from a measure until `n` frames asked for after it are drawn. */
  c?: Rect;
  n?: number;
  /** From a measure until the worker answers it: whether the canvas hangs from its bottom. */
  up?: boolean;
}

/**
 * The windows to draw for one frame, as jobs for the worker.
 *
 * A canvas covers at most two screens of its ply's span. A ply more than a
 * screen away is emptied. A canvas with no window, or with the screen within
 * a quarter screen of an edge its span runs past, gets a new window centred
 * on the screen. Any other is drawn where it is: in motion while on screen,
 * and always when `force` is set or the canvas is still cut after a measure
 * (one more drawing takes the cut off). Still, a canvas is drawn only when it
 * moves.
 *
 * @param plies The plies, in page order.
 * @param st The screen's top, page px from `.lines-root`.
 * @param vh The screen's height in px.
 * @param still Reduced motion.
 * @param force Draw every placed canvas.
 * @returns One job per canvas to draw or empty.
 * @example
 * jobs([{ cv, top: 300, x: 0, y: 0, h: -1, s: [250, 950] }], 0, 800, false, false);
 * // [[0, 250, 700]]
 */
export function jobs(plies: Ply[], st: number, vh: number, still: boolean, force: boolean): Job[] {
  return plies.flatMap((p, k): Job[] => {
    const s = p.s;
    if (!s || s[1] < st - vh || s[0] > st + 2 * vh) return p.h ? [[k, p.y, 0]] : [];
    const [a, z] = s,
      b = p.y + p.h,
      h = Math.min(z - a, 2 * vh);
    return p.h < 1 || (p.y > a && st < p.y + vh / 4) || (b < z && st + vh > b - vh / 4)
      ? [[k, Math.round(Math.max(a, Math.min(z - h, st - vh / 2))), h]]
      : force || p.c || !(still || p.y > st + vh + 40 || b < st - 40)
        ? [[k, p.y, p.h]]
        : [];
  });
}
