/**
 * The layer-line runtime, main-thread half: measures the page's plies, hands
 * their canvases to the worker (`lines.worker.ts`), asks it for frames, 30 a
 * second at most, and places each canvas.
 *
 * The DOM contract is Task 5's (see `components/ui/Card.tsx`): `.lines-root`
 * holds `.ply` wrappers, each with a `canvas.ply-lines` then one `.card`. The
 * first ply is the sky; the last is the tail. Positions are `offsetTop` chains
 * relative to `.lines-root`, as in the reference `layout()`.
 *
 * Canvases are windowed: each covers at most two screens of its ply's lines,
 * and moves when the screen comes within a quarter screen of its edge. A move
 * takes two steps: the worker draws the new window, says so, and only then
 * does the canvas move. Until then the old window stays put; the quarter
 * screen covers the gap. A ply more than a screen away holds no pixels.
 * Only the top is set: the canvas's height follows the bitmap the worker
 * commits, so a window that changes height changes in one step.
 *
 * When the page is measured again (a card grows, say), each canvas keeps its
 * place on the page, not on its card, until the worker has drawn the new
 * layout: the lines belong to the page, so a card that grows must not drag
 * them down for a frame. The worker draws the new layout as soon as it has
 * it, into the windows the canvases hold, without waiting to be asked: the
 * cards have already moved on screen, and each frame the lines lag shows as a
 * flicker. A window may change height there. The canvas's box follows from
 * one fixed edge, set here before the worker draws: the bottom for a ply that
 * moved up (its lines now start higher), the top for any other.
 *
 * Pixel density adapts to the screen. Lines start at the device's ratio, at
 * most 2. A frame asked for late (the last still with the worker, or no
 * animation frame from the browser) means the screen cannot take that many
 * pixels 30 times a second (canvas pixels, not script, are the cost on a 2x
 * screen). After {@link SLOW_RUN} slow frames in a row
 * the density drops by half a step, to no less than 1, and the page is
 * measured again. The tab keeps the lower density.
 *
 * One worker serves the tab. A canvas can be handed over only once, and React
 * keeps a page's canvases when only its params change, so the worker and
 * its canvases outlive each run.
 *
 * The page is measured again when the root or any card changes size, when
 * plies come or go under the root (a search mounts cards without the root
 * changing size), on a theme change and on a reduced-motion change. Each
 * measure observes the cards it has not seen and hands over the canvases it
 * has not handed over; the worker lets go of canvases no longer on the page.
 *
 * Kept small on purpose: `scripts/check-lines-size.mjs` holds this module and
 * what it imports to 3072 bytes, minified and gzipped.
 */
/* eslint-disable functional/no-let, functional/immutable-data -- a DOM runtime: state lives in closures and mutates by design */
import { cardRect, hole, plyBox, sit, type Rect } from "./box";
import { installProbe } from "./probe";
import type { DrawMsg, FromWorker, Job, KeepMsg, LayoutMsg, PlyBox } from "./protocol";
import { jobs, type Ply } from "./window";

/**
 * A frame asked for later than this after the one before, in ms, counts as
 * slow: the lines are below 22 frames a second. Above 40, so that a 50Hz or
 * 75Hz screen, where every frame comes 40ms after the last, is not slow. A
 * busy page counts too (six late frames in a row, with no long gap between):
 * the lines cannot tell it from a slow screen, and fewer pixels help both.
 */
const SLOW_MS = 45;
/** A gap this long, in ms, is a pause (a hidden tab, nothing on screen), not a slow frame. */
const PAUSE = 1000;
/** Slow frames in a row, in motion, before the density drops. */
const SLOW_RUN = 6;

let wk: Worker | undefined,
  dead = false,
  /** The tab's density ceiling, lowered while frames come back slowly. */
  cap = 2,
  gen = 0,
  nextId = 0;
/** Canvases handed to the worker, and the id each was given. */
const ids = new WeakMap<HTMLCanvasElement, number>();

/**
 * Start drawing the layer lines under `root` (the page's `.lines-root`).
 * Adds `lines-on` to `root` once the first frame is drawn, so the canvases
 * fade in. Without `OffscreenCanvas` or `transferControlToOffscreen` it draws
 * nothing. On any failure (a worker that cannot draw or throws) it stops,
 * removes `lines-on`, and logs nothing: the page is complete without lines.
 *
 * @param root The `.lines-root` element.
 * @returns A function that stops the run: it cancels the frame, removes
 *   every observer and listener, and has the worker empty every canvas.
 *   Calling it twice is harmless.
 * @example
 * const stop = startLines(document.querySelector<HTMLElement>(".lines-root")!);
 * // later, on route change
 * stop();
 */
export function startLines(root: HTMLElement): () => void {
  if (
    dead ||
    typeof OffscreenCanvas == "undefined" ||
    !HTMLCanvasElement.prototype.transferControlToOffscreen
  )
    return () => {};
  try {
    wk ||= new Worker(new URL("./lines.worker.ts", import.meta.url));
  } catch {
    // No worker (a blocked script, say): no lines, silently.
    dead = true;
    return () => {};
  }
  const w = wk,
    motion = matchMedia("(prefers-reduced-motion: reduce)"),
    off = new AbortController(),
    signal = off.signal;
  let plies: Ply[] = [],
    W = 0,
    still = false,
    raf = 0,
    last = -1e9,
    g = 0,
    /** The last layout sent to the worker, as text: a measure that reads the same sends nothing. */
    sent = "",
    ready = false,
    busy = false,
    /** The density sent with the last layout, and slow frames in a row. */
    dpr = 1,
    slow = 0,
    /** The last animation frame, and the shortest time between two: the screen's own rate. */
    prev = -1e9,
    fast = 1e9,
    // e2e probe state: the frozen clock, a forced redraw, and who waits on it
    spent = 0,
    frozen: number | null = null,
    force = false,
    waiters: (() => void)[] = [],
    pend = waiters;
  /** The cards being observed for size. */
  const seen = new Set<Element>();

  const fail = () => {
    stop();
    root.classList.remove("lines-on");
  };
  /** Run `fn`; on any throw stop for good and take the lines away. */
  const guard = (fn: () => void) => {
    try {
      if (!signal.aborted) fn();
    } catch {
      fail();
    }
  };
  /**
   * Set a ply's canvas at its window's page y; no window takes it off. The
   * height is left to the canvas: it follows the bitmap the worker commits,
   * so a window that grows never shows its new drawing squeezed into the old box.
   * With `cut`, the canvas shows nowhere over that card. With `foot`, the
   * canvas hangs from its bottom edge, `foot` px above the ply's own: a
   * taller bitmap then grows upwards.
   */
  const place = (p: Ply, cut?: Rect, foot?: number) => {
    p.cv.style.cssText = p.h > 0 ? sit(p.y - p.top, -p.x, W, foot, cut && hole(cut, p.y)) : "";
    return p;
  };

  /**
   * Read the page: colours, motion, pixel ratio, every ply and card; send them
   * to the worker. Observes each new card and hands over each new canvas.
   */
  const measure = () => {
    const cs = getComputedStyle(root),
      // Each ply as it will be placed, once this measure is known to be a new layout.
      found: (() => Ply)[] = [],
      boxes: PlyBox[] = [],
      keep: number[] = [],
      // What this measure read of each ply: the same reading twice is the same layout.
      key: unknown[] = [],
      fresh: HTMLCanvasElement[] = [],
      // Each canvas's window before this measure, kept while the page width holds.
      was = new Map(root.clientWidth == W ? plies.map((p) => [p.cv, p]) : []),
      paper = cs.getPropertyValue("--paper"),
      ink = cs.getPropertyValue("--wave"),
      // Read each time: a zoom or a move to another screen changes it.
      d = Math.min(cap, devicePixelRatio || 1);
    // The card before the ply being read, in page px; no card before the first.
    let cut: Rect = [0, 0, 0, 0];
    W = root.clientWidth;
    still = motion.matches;
    // A card gone from the page is no longer observed, so it can be freed.
    for (const c of seen) if (!c.isConnected) (seen.delete(c), ro.unobserve(c));
    for (const el of root.querySelectorAll<HTMLElement>(".ply")) {
      const cv = el.querySelector("canvas"),
        card = el.querySelector<HTMLElement>(".card");
      if (!cv || !card) continue;
      // Observing again would report again, so each card is observed once.
      if (!seen.has(card)) (seen.add(card), ro.observe(card));
      if (!ids.has(cv)) fresh.push(cv);
      keep.push(ids.get(cv) ?? nextId + fresh.length - 1);
      // A sticky ply floats above the lines: it is not in the stack, and its canvas stays empty.
      if (getComputedStyle(el).position == "sticky") {
        cv.style.cssText = "";
        continue;
      }
      const box = plyBox(el, card, keep[keep.length - 1]!),
        o = was.get(cv),
        p: Ply = { cv, top: box.top, x: el.offsetLeft, y: 0, h: -1 },
        // A measure the worker has not answered keeps its edge: only that edge is still known.
        up = o && (o.up ?? box.top < o.top),
        c = cut;
      boxes.push({ ...box, up });
      key.push(box, !!up, p.x);
      // A placed canvas keeps its place on the page, not on its card, until the worker has drawn
      // the new layout: the lines belong to the page, so a card that grows must not drag them
      // down. Its old drawing must not cover the card before it, which may have grown: cut it out.
      // The worker draws the new layout at once and may change the window's height: a ply that
      // moved up hangs its canvas from the bottom, so the bitmap grows up to its new lines. The
      // worker is told which edge (`up`), and keeps that one.
      found.push(() =>
        o
          ? place({ ...p, y: o.y, h: o.h, c, n: 1, up }, c, up ? box.bottom - o.y - o.h : undefined)
          : p,
      );
      cut = cardRect(card, box);
    }
    // Nothing the lines are drawn from has changed: a modal opened over the page, or a card
    // rendered again in place. The worker holds this layout already. Sending it again would
    // redraw every canvas and cut each one out for two frames, to show the same picture.
    const now = JSON.stringify([W, still, d, paper, ink, keep, key]);
    if (!fresh.length && now == sent) return;
    sent = now;
    ready = false;
    slow = 0;
    g = ++gen;
    if (fresh.length) {
      const o = fresh.map((cv) => (ids.set(cv, nextId++), cv.transferControlToOffscreen()));
      w.postMessage({ c: fresh.map((cv) => ids.get(cv)), o }, o);
    }
    plies = found.map((f) => f());
    // Too few plies to draw: still tell the worker which canvases remain, so it frees the rest.
    if (plies.length < 2) return w.postMessage({ keep } satisfies KeepMsg);
    const msg: LayoutMsg = { g, W, still, dpr: (dpr = d), paper, ink, plies: boxes, keep };
    w.postMessage(msg);
  };

  /**
   * The worker drew these windows for this layout: set each canvas at its own. With `cut` the
   * card above stays cut out: the word that a layout was drawn can come before the screen
   * shows the drawing, and the old one would cover that card. For the same reason the cut
   * outlives the first frame asked for after it and goes with the second: the worker's drawing
   * with the layout holds the lines of the ply before, which run behind that card. `jobs` asks
   * for a frame while a cut is on.
   */
  const put = (f: Job[], cut?: 1) => {
    for (const [k, y, h] of f) {
      const p = plies[k] as Ply,
        c = cut || p.n! > 0 ? p.c : undefined;
      if (!cut) p.n!--;
      if (p.y != y || p.h != h || p.cv.style.clipPath || p.cv.style.bottom)
        place(Object.assign(p, { y, h }), c);
      Object.assign(p, { c, up: undefined });
    }
  };

  const onmessage = ({ data: d }: MessageEvent<FromWorker>) =>
    guard(() => {
      // The worker could not draw: stop for good (`guard` takes the lines away).
      if ("fail" in d) throw (dead = true);
      if ("s" in d) {
        if (d.g == g) {
          d.s.forEach((s, k) => {
            const p = plies[k] as Ply;
            p.s = s;
            // A kept window its new span no longer holds gets a new window.
            if (s && p.h > 0 && (p.y < s[0] || p.y + p.h > s[1])) p.h = -1;
          });
          // The worker drew these with the layout, at once.
          put(d.f, 1);
          ready = true;
          request();
        }
        return;
      }
      if (!("f" in d)) return;
      const t0 = performance.now();
      busy = false;
      // The worker has drawn each window: now move the canvas to it. A frame for an older layout is let be.
      if (d.g == g) {
        put(d.f);
        if (d.f.some((j) => j[2])) root.classList.add("lines-on");
      }
      if (process.env.NEXT_PUBLIC_E2E) {
        record(spent + performance.now() - t0, d.ms);
        if (d.g == g) pend.forEach((r) => r());
        else waiters.push(...pend);
      }
      // Still, a scroll during the frame may need another.
      if (still) request();
    });
  const onerror = () => {
    dead = true;
    fail();
  };
  w.onmessage = onmessage;
  w.onerror = onerror;

  /** Work out which windows to move or redraw, and ask the worker for them. */
  const frame = (ms: number) => {
    const t0 = performance.now(),
      st = -root.getBoundingClientRect().top,
      vh = innerHeight,
      f = jobs(plies, st, vh, still, force),
      gap = ms - last;
    if (f.length) last = ms;
    // In motion a frame is asked for every 33ms or so, unless the last is still with the worker
    // or the browser ran no animation frame: either way the screen cannot keep up. Timing the
    // worker's answer alone missed the second: the worker answers at once and the browser's
    // graphics process falls behind. A screen under 45Hz shows every second frame later than
    // SLOW_MS, so the limit is two of its own frames, to 65ms at most. The density drops
    // in place of this frame, not after it: its answer would be for a layout already gone.
    if (
      f.length &&
      !still &&
      (slow = gap > Math.max(SLOW_MS, Math.min(2 * fast + 5, 65)) && gap < PAUSE ? slow + 1 : 0) >=
        SLOW_RUN &&
      dpr > 1
    ) {
      cap = Math.max(1, dpr - 0.5);
      measure();
      return;
    }
    if (process.env.NEXT_PUBLIC_E2E) {
      force = false;
      pend = waiters;
      waiters = [];
      if (!f.length) pend.forEach((r) => r());
    }
    if (!f.length) return;
    busy = true;
    const msg: DrawMsg = {
      g,
      f,
      st,
      vh,
      t: (process.env.NEXT_PUBLIC_E2E ? (frozen ?? ms) : ms) / 1000,
    };
    w.postMessage(msg);
    if (process.env.NEXT_PUBLIC_E2E) spent = performance.now() - t0;
  };

  /** One animation frame: in motion, loop at 30 a second at most; still, once. One frame in flight. */
  const tick = (ms: number) => {
    raf = 0;
    fast = Math.min(fast, ms - prev);
    prev = ms;
    guard(() => {
      if (!still) request();
      if (ready && !busy && (still || force || ms - last >= 30)) frame(ms);
    });
  };
  /**
   * Ask for a frame, unless one is pending. A hidden tab runs no animation
   * frames, so the loop, and the worker with it, stops while hidden.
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
    // The worker stays for the next run; this run stops listening to it, so
    // nothing holds this page, and asks it to empty every canvas.
    if (w.onmessage == onmessage) w.onmessage = null;
    if (w.onerror == onerror) w.onerror = null;
    w.postMessage({ keep: null } satisfies KeepMsg);
  };
  const record = process.env.NEXT_PUBLIC_E2E
    ? installProbe(root, {
        freeze: (ms) =>
          new Promise<void>((done) => {
            frozen = ms;
            force = true;
            waiters.push(done);
            request();
          }),
        worker: w,
        id: (cv) => ids.get(cv),
        dpr: () => dpr,
      })
    : () => {};

  // The root here; each card as `measure` first sees it.
  ro.observe(root);
  mo.observe(document.documentElement, { attributeFilter: ["class"] });
  // Plies that come or go (a search's results) may not change the root's size.
  mo.observe(root, { childList: true, subtree: true });
  // Still, a scroll may need a canvas moved; in motion the loop sees to it.
  addEventListener("scroll", () => still && request(), { passive: true, signal });
  motion.addEventListener("change", remeasure, { signal });
  remeasure();
  return stop;
}
