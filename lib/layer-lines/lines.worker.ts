/**
 * The layer-line worker: the line maths, the brush and the drawing, off the
 * main thread. It holds every line canvas (handed over with
 * `transferControlToOffscreen`), sizes them and draws them. See `protocol.ts`
 * for the messages.
 *
 * It keeps no loop of its own: it draws when the main thread asks, one frame
 * in flight. So a hidden tab, which runs no animation frames on the main
 * thread, asks for nothing, and reduced motion asks for one still frame per
 * change.
 *
 * Kept small on purpose: `scripts/check-lines-size.mjs` holds this module and
 * what it imports to 3072 bytes, minified and gzipped.
 */
/* eslint-disable functional/no-let, functional/immutable-data -- worker state lives in module scope and mutates by design */
import { makePool, type Stroke } from "./brush";
import { drawPly } from "./draw";
import { LIFT, OVER, assignPlies, buildLines, type Line } from "./field";
import type { FromWorker, Job, LayoutMsg, Span, ToWorker } from "./protocol";

let layout: LayoutMsg | undefined,
  lines: Line[][] = [],
  /** For each ply, the page y its sheets of paper must reach: the foot of all behind its canvas. */
  under: number[] = [],
  pool: Stroke[][] = [],
  poolWidth = -1,
  /** The last draw request's screen top, screen height and time. */
  at = [0, 0, 0];
/** Every canvas handed over, by id. */
const canvases = new Map<number, OffscreenCanvas>();
/** The window each canvas holds, by id: its page y and height. */
const wins = new Map<number, [y: number, h: number]>();

/** Size a canvas's backing store; `0` gives its pixels back. */
const size = (cv: OffscreenCanvas, w: number, h: number) => {
  if (cv.width != w) cv.width = w;
  if (cv.height != h) cv.height = h;
};

/**
 * Size ply `k`'s canvas to a window of the current layout and draw it, for
 * the screen and time of the last draw request. Height 0 empties it. An id it
 * never got (a handover that failed) is skipped, not fatal to the tab's lines.
 * With `prev`, the lines of the ply before are drawn too, first.
 */
const draw = (k: number, y: number, h: number, prev?: boolean) => {
  const L = layout!,
    { dpr, W } = L,
    id = L.plies[k]!.id,
    cv = canvases.get(id);
  if (!cv) return;
  size(cv, h && Math.round(W * dpr), Math.round(h * dpr));
  if (!h) return void wins.delete(id);
  wins.set(id, [y, h]);
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawPly(g, {
    lines: prev ? lines[k - 1]!.concat(lines[k]!) : lines[k]!,
    pool,
    width: W,
    top: y,
    height: h,
    under: under[k]!,
    t: at[2]!,
    scrollTop: at[0]!,
    viewport: at[1]!,
    still: L.still,
    paper: L.paper,
    ink: L.ink,
  });
};

/**
 * Handle one message from the main thread. Canvases are kept. A keep list
 * (alone, or in a layout) empties and lets go of canvases. A layout builds
 * the field, draws it at once into every canvas that holds a window, and
 * answers with the spans and those windows: a card that changes size is on
 * screen at once, so the lines must not wait for the main thread to ask. A
 * draw request sizes and draws each window and answers with the windows
 * drawn. Any throw answers `{ fail: 1 }`.
 *
 * @param d The message.
 * @param post Sends the answer.
 * @example
 * self.onmessage = (e) => paint(e.data, (m) => self.postMessage(m));
 */
export function paint(d: ToWorker, post: (m: FromWorker) => void): void {
  try {
    if ("o" in d) {
      d.c.forEach((id, i) => canvases.set(id, d.o[i]!));
      return;
    }
    if (process.env.NEXT_PUBLIC_E2E && "q" in d) {
      let a = 0,
        px: ImageData | null = null;
      for (const cv of canvases.values()) a += cv.width * cv.height;
      const cv = d.r && canvases.get(d.r[0]);
      if (d.r && cv?.width && cv.height) {
        const [, x, y, w, h] = d.r;
        px = cv.getContext("2d")!.getImageData(x, y, w || cv.width - x, h || cv.height - y);
      }
      post({ q: d.q, d: px, a });
      return;
    }
    if ("keep" in d) {
      const on = new Set("plies" in d ? d.plies.map((p) => p.id) : []);
      // A canvas no ply draws (a sticky ply's, or any after a release) is emptied;
      // one no longer on the page is let go.
      for (const [id, cv] of canvases) {
        if (!on.has(id)) (size(cv, 0, 0), wins.delete(id));
        if (d.keep && !d.keep.includes(id)) canvases.delete(id);
      }
      if (!("plies" in d)) return;
      // A card without data-over comes as 0: it takes the default.
      for (const p of d.plies) p.over ||= OVER;
      // A page of a new width is laid out afresh: its windows wait to be asked for.
      const same = layout?.W == d.W,
        { plies, W, still } = (layout = d),
        n = plies.length - 1,
        all = buildLines({ width: W, title: plies[0]!, yEnd: plies[n]!.bottom + 30, still });
      lines = plies.map(() => []);
      // The tail is the last card: assignPlies never passes it, so lines run on past the footer.
      assignPlies(all, plies.slice(1), W, still).forEach((k, i) => lines[k]!.push(all[i]!));
      if (W != poolWidth) pool = makePool((poolWidth = W));
      // What each ply's sheets of paper must hide: all behind its canvas, so the plies before it
      // and their lines, down to the lowest of them. 4px past a ply's foot: a canvas whose
      // bitmap width was rounded is drawn a little small, and a card's border must not show.
      let u = 0;
      under = lines.map((ls, k) => {
        const r = (u = Math.max(u, (plies[k - 1]?.bottom ?? -4) + 4));
        for (const l of ls) u = Math.max(u, l.y + l.amp * 1.6 + 8);
        return r;
      });
      // A canvas holds the lines behind its own card: from the first crest down to the last trough.
      const s = lines.map((ls, k): Span => {
        const f = ls[0],
          z = ls[ls.length - 1],
          p = plies[k]!;
        return f && z
          ? [
              Math.floor(f.y - 1.3 * f.amp * 1.6 - LIFT - 8),
              k < n ? Math.max(p.bottom, Math.ceil(z.y + z.amp * 1.6 + 8)) : p.bottom,
            ]
          : null;
      });
      // Draw the new layout now, into each canvas that holds a window: the cards have moved on
      // screen already. A canvas's box follows its bitmap from one fixed edge, so a window may
      // change height here, at most two screens. The main thread says which edge (`up`): the
      // bottom for a ply that moved up, whose lines now start higher, else the top.
      const f: Job[] = [],
        m = 2 * at[1]!;
      s.forEach((sp, k) => {
        const p = plies[k]!,
          w = wins.get(p.id);
        if (!w || !sp || !same) return;
        const b = w[0] + w[1],
          y = p.up ? Math.max(sp[0], b - m) : w[0],
          h = p.up ? b - y : Math.min(sp[1] - y, m);
        // A window its ply's new lines do not reach is left for the main thread to ask again.
        // A window that keeps its top may start above its ply's new lines, where the ply before
        // now draws. That ply's canvas often must grow to reach there, and a canvas that changes
        // size reaches the screen a frame after one that does not: so this canvas draws those
        // lines too, until the next frame asked for. The main thread keeps the card above cut out.
        if (h > 0 && y < sp[1] && y + h > sp[0]) (draw(k, y, h, !p.up && k > 0), f.push([k, y, h]));
      });
      post({ g: d.g, s, f });
      return;
    }
    if (!("f" in d)) return;
    const t0 = performance.now();
    at = [d.st, d.vh, d.t];
    for (const j of d.f) draw(...j);
    post({ g: d.g, f: d.f, ms: performance.now() - t0 });
  } catch {
    post({ fail: 1 });
  }
}

// In a worker only: tests import this module into a window.
if (typeof document == "undefined")
  onmessage = (e: MessageEvent<ToWorker>) => paint(e.data, (m) => postMessage(m));
