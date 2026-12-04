/**
 * The layer-line runtime: measures the page's plies, works out the one field
 * of lines, and draws each ply's lines onto its canvas, 30 frames a second
 * at most.
 *
 * The DOM contract is Task 5's (see `components/ui/Card.tsx`): `.lines-root`
 * holds `.ply` wrappers, each with a `canvas.ply-lines` then one `.card`. The
 * first ply is the sky; the last is the tail. Positions are `offsetTop` chains
 * relative to `.lines-root`, as in the reference `layout()`.
 *
 * Canvases are windowed: each covers at most two screens of its ply's lines,
 * and moves (and is redrawn in the same frame) when the screen comes within a
 * quarter screen of its edge. A ply more than a screen away holds no pixels.
 *
 * Kept small on purpose: `scripts/check-lines-size.mjs` holds this module and
 * what it imports to 3072 bytes, minified and gzipped.
 */
/* eslint-disable functional/no-let, functional/immutable-data -- a DOM runtime: state lives in closures and mutates by design */
import { makePool, type Stroke } from "./brush";
import { drawPly } from "./draw";
import { installProbe } from "./probe";
import { LIFT, OVER, assignPlies, buildLines, type Box, type Line } from "./field";

/**
 * One ply as the runtime sees it: its card's `Box`, plus its canvas. Page y
 * and x are measured from `.lines-root`.
 */
interface Ply extends Box {
  cv: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** The ply's own top, left and bottom. */
  top: number;
  x: number;
  bottom: number;
  /** The lines its canvas draws, and the span they need: first crest (`a`) to last trough (`z`). */
  lines: Line[];
  a: number;
  z: number;
  /** Where the canvas sits now: top `y`, height `h`. `h` is 0 when it holds no pixels, -1 before it is placed. */
  y: number;
  h: number;
}

/**
 * Start drawing the layer lines under `root` (the page's `.lines-root`).
 * Adds `lines-on` to `root` once the page is measured, so the canvases fade
 * in. On any failure (no 2D context, a frame that throws) it stops, removes
 * `lines-on`, and logs nothing: the page is complete without lines.
 *
 * @param root The `.lines-root` element.
 * @returns A function that stops the run: it cancels the frame and removes
 *   every observer and listener. Calling it twice is harmless.
 * @example
 * const stop = startLines(document.querySelector<HTMLElement>(".lines-root")!);
 * // later, on route change
 * stop();
 */
export function startLines(root: HTMLElement): () => void {
  const dpr = Math.min(2, window.devicePixelRatio || 1),
    motion = matchMedia("(prefers-reduced-motion: reduce)"),
    off = new AbortController(),
    signal = off.signal;
  let plies: Ply[] = [],
    W = 0,
    pool: Stroke[][] = [],
    paper = "",
    ink = "",
    still = false,
    raf = 0,
    last = -1e9,
    frozen: number | null = null;

  /** Run `fn`; on any throw stop for good and take the lines away. */
  const guard = (fn: () => void) => {
    try {
      if (!signal.aborted) fn();
    } catch {
      stop();
      root.classList.remove("lines-on");
    }
  };

  /** Size the canvas's element and backing store. `h` 0 releases its pixels. */
  const place = (p: Ply, y: number, h: number) => {
    const { cv } = p,
      bw = Math.round(W * dpr),
      bh = Math.round(h * dpr);
    p.y = y;
    p.h = h;
    cv.style.cssText = `top:${y - p.top}px;height:${h}px;left:${-p.x}px;width:${W}px`;
    if (cv.width != bw) cv.width = bw;
    if (cv.height != bh) cv.height = bh;
  };

  /** Read the page: colours, motion, every ply and card; build the field and the brush. */
  const measure = () => {
    const cs = getComputedStyle(root),
      found: Ply[] = [],
      w = root.clientWidth;
    paper = cs.getPropertyValue("--paper");
    ink = cs.getPropertyValue("--wave");
    still = motion.matches;
    for (const el of root.querySelectorAll<HTMLElement>(".ply")) {
      const cv = el.querySelector("canvas"),
        card = el.querySelector<HTMLElement>(".card");
      if (!cv || !card) continue;
      // A sticky ply floats above the lines: it is not in the stack, and its canvas stays empty.
      if (getComputedStyle(el).position == "sticky") {
        cv.height = 0;
        continue;
      }
      const g = cv.getContext("2d");
      if (!g) throw 0;
      // The contract: `root` is the ply's offsetParent and the ply is the card's, as in the reference.
      const c = getComputedStyle(card),
        top = el.offsetTop,
        x = el.offsetLeft,
        ds = card.dataset;
      found.push({
        left: x + card.offsetLeft,
        inkBottom:
          top +
          card.offsetTop +
          card.offsetHeight -
          parseFloat(c.paddingBottom) -
          parseFloat(c.borderBottomWidth) -
          (Number(ds.ink) || 0),
        over: Number(ds.over) || OVER,
        rest: Number(ds.rest),
        cv,
        g,
        top,
        x,
        bottom: top + el.offsetHeight,
        lines: [],
        a: 0,
        z: 0,
        y: 0,
        h: -1,
      });
    }
    plies = found;
    const n = found.length - 1;
    if (n < 1) return;
    const title = found[0] as Ply,
      lines = buildLines({ width: w, title, yEnd: (found[n] as Ply).bottom + 30, still });
    // The tail is the last card: assignPlies never passes it, so lines run on past the footer.
    assignPlies(lines, found.slice(1), w, still).forEach((k, i) =>
      (found[k] as Ply).lines.push(lines[i] as Line),
    );
    found.forEach((p, k) => {
      // A canvas holds the lines behind its own card: from the first crest down to the last trough.
      const f = p.lines[0],
        z = p.lines[p.lines.length - 1];
      p.a = f ? Math.floor(f.y - 1.3 * f.amp * 1.6 - LIFT - 8) : p.top;
      p.z = z && k < n ? Math.max(p.bottom, Math.ceil(z.y + z.amp * 1.6 + 8)) : p.bottom;
    });
    if (w != W) pool = makePool((W = w));
    request();
    // The canvases fade in over 600ms; the first frame is drawn on the next animation frame.
    root.classList.add("lines-on");
  };

  /** Move each canvas's window if the screen nears its edge, then draw what needs it. */
  const frame = (ms: number) => {
    const t0 = process.env.NEXT_PUBLIC_E2E ? performance.now() : 0,
      st = -root.getBoundingClientRect().top,
      vh = innerHeight;
    for (const p of plies) {
      if (!p.lines.length || p.z < st - vh || p.a > st + 2 * vh) {
        if (p.h) place(p, p.top, 0);
        continue;
      }
      const b = p.y + p.h;
      if (p.h < 1 || (p.y > p.a && st < p.y + vh / 4) || (b < p.z && st + vh > b - vh / 4)) {
        const h = Math.min(p.z - p.a, 2 * vh);
        place(p, Math.round(Math.max(p.a, Math.min(p.z - h, st - vh / 2))), h);
        // Still, a canvas is drawn only when it moves; in motion, only while on screen.
      } else if (still || p.y > st + vh + 40 || b < st - 40) continue;
      p.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPly(p.g, {
        lines: p.lines,
        pool,
        width: W,
        top: p.y,
        height: p.h,
        t: (process.env.NEXT_PUBLIC_E2E ? (frozen ?? ms) : ms) / 1000,
        scrollTop: st,
        viewport: vh,
        still,
        paper,
        ink,
      });
    }
    if (process.env.NEXT_PUBLIC_E2E) record(performance.now() - t0);
  };

  /** One animation frame: in motion, loop at 30 a second at most; still, draw once. */
  const tick = (ms: number) => {
    raf = 0;
    guard(() => {
      if (!still) request();
      if (still || ms - last >= 30) frame((last = ms));
    });
  };
  /**
   * Ask for a frame, unless one is pending. A hidden tab runs no animation
   * frames, so the loop stops while hidden and runs on when shown.
   */
  const request = () => {
    raf ||= requestAnimationFrame(tick);
  };
  const remeasure = () => guard(measure);

  const ro = new ResizeObserver(remeasure),
    mo = new MutationObserver(remeasure);
  const stop = () => {
    off.abort();
    cancelAnimationFrame(raf);
    ro.disconnect();
    mo.disconnect();
  };
  const record = process.env.NEXT_PUBLIC_E2E
    ? installProbe(root, (ms) => {
        frozen = ms;
        guard(() => frame(performance.now()));
      })
    : () => {};

  // Observing again would report again, so every card is observed once, here; the root catches the rest.
  for (const el of [root, ...root.querySelectorAll(".card")]) ro.observe(el);
  mo.observe(document.documentElement, { attributeFilter: ["class"] });
  // Still, a scroll may need a canvas moved; in motion the loop sees to it.
  addEventListener("scroll", () => still && request(), { passive: true, signal });
  motion.addEventListener("change", remeasure, { signal });
  document.fonts?.ready.then(remeasure);
  remeasure();
  return stop;
}
