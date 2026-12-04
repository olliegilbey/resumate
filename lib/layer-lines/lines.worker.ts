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
import type { FromWorker, LayoutMsg, Span, ToWorker } from "./protocol";

let layout: LayoutMsg | undefined,
  lines: Line[][] = [],
  pool: Stroke[][] = [],
  poolWidth = -1;
/** Every canvas handed over, by id. */
const canvases = new Map<number, OffscreenCanvas>();

/** Size a canvas's backing store; `0` gives its pixels back. */
const size = (cv: OffscreenCanvas, w: number, h: number) => {
  if (cv.width != w) cv.width = w;
  if (cv.height != h) cv.height = h;
};

/**
 * Handle one message from the main thread. Canvases are kept. A keep list
 * (alone, or in a layout) empties and lets go of canvases. A layout builds
 * the field and answers with each ply's span. A draw request sizes and draws
 * each window and answers with the windows drawn. Any throw answers
 * `{ fail: 1 }`.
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
        if (!on.has(id)) size(cv, 0, 0);
        if (d.keep && !d.keep.includes(id)) canvases.delete(id);
      }
      if (!("plies" in d)) return;
      // A card without data-over comes as 0: it takes the default.
      for (const p of d.plies) p.over ||= OVER;
      const { plies, W, still } = (layout = d),
        n = plies.length - 1,
        all = buildLines({ width: W, title: plies[0]!, yEnd: plies[n]!.bottom + 30, still });
      lines = plies.map(() => []);
      // The tail is the last card: assignPlies never passes it, so lines run on past the footer.
      assignPlies(all, plies.slice(1), W, still).forEach((k, i) => lines[k]!.push(all[i]!));
      if (W != poolWidth) pool = makePool((poolWidth = W));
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
      post({ g: d.g, s });
      return;
    }
    if (!("f" in d)) return;
    const t0 = performance.now(),
      L = layout!,
      { dpr, W } = L;
    for (const [k, y, h] of d.f) {
      const cv = canvases.get(L.plies[k]!.id);
      // An id it never got (a handover that failed) is skipped, not fatal to the tab's lines.
      if (!cv) continue;
      size(cv, h && Math.round(W * dpr), Math.round(h * dpr));
      if (!h) continue;
      const g = cv.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPly(g, {
        lines: lines[k]!,
        pool,
        width: W,
        top: y,
        height: h,
        t: d.t,
        scrollTop: d.st,
        viewport: d.vh,
        still: L.still,
        paper: L.paper,
        ink: L.ink,
      });
    }
    post({ g: d.g, f: d.f, ms: performance.now() - t0 });
  } catch {
    post({ fail: 1 });
  }
}

// In a worker only: tests import this module into a window.
if (typeof document == "undefined")
  onmessage = (e: MessageEvent<ToWorker>) => paint(e.data, (m) => postMessage(m));
