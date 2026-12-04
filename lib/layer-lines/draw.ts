/**
 * Draw one ply's layer lines onto its canvas.
 *
 * The body of the reference `draw()` for one canvas
 * (`docs/superpowers/specs/2026-12-04-design-system-overhaul-reference.html`):
 * each line settles as it enters the screen, fills the paper below it, then
 * bends the brush's stroke outlines to its wave and fills them with ink.
 * Every constant and the order of operations are the reference's.
 */
/* eslint-disable functional/no-let -- verbatim port of the approved reference; the loops mutate by design */
import { FS, type Stroke } from "./brush";
import { LIFT, sample, type Line } from "./field";

/** How far past the drawn range a line may sit and still reach into it, in px. */
const REACH = 140;

/** Scratch shared by every call: the wave (`Y`) and its pressure (`V`) every `SL` px, and one `sample`. */
let Y = new Float32Array(0),
  V = Y,
  SL = 12;
const out = new Float64Array(2);

/**
 * What {@link drawPly} needs to draw one canvas.
 *
 * @example
 * const o: DrawOptions = { lines, pool, width: 1280, top: 900, height: 1600, t: 12.3,
 *   scrollTop: 1200, viewport: 800, still: false, paper: "#f4f0e4", ink: "#4d699b" };
 */
export interface DrawOptions {
  /** The lines this ply's canvas draws, in order down the page. */
  lines: readonly Line[];
  /** The brush, from `makePool(width)`. */
  pool: Stroke[][];
  /** Page width in CSS px. */
  width: number;
  /** Page y of the canvas's top edge, in px (page y is measured from `.lines-root`). */
  top: number;
  /** Canvas height in CSS px. */
  height: number;
  /** Time in seconds. */
  t: number;
  /** Page y of the top of the screen. */
  scrollTop: number;
  /** Screen height in px. */
  viewport: number;
  /** Reduced motion: no travel, no settle, and the whole canvas is drawn. */
  still: boolean;
  /** Paper colour (the `--paper` token). */
  paper: string;
  /** Ink colour (the `--wave` token). */
  ink: string;
}

/**
 * Clear the canvas and draw its lines. The caller sets the device-pixel
 * transform; this works in CSS px with y measured from the canvas top.
 *
 * In motion only the lines near the screen are drawn, since the loop redraws
 * every frame. Still, the whole canvas is drawn, since it is drawn once.
 *
 * @param g The canvas's 2D context, with its transform set.
 * @param o What to draw; see {@link DrawOptions}.
 * @example
 * g.setTransform(dpr, 0, 0, dpr, 0, 0);
 * drawPly(g, { lines, pool, width, top, height, t: ms / 1000, scrollTop, viewport,
 *   still: false, paper, ink });
 */
export function drawPly(g: CanvasRenderingContext2D, o: DrawOptions): void {
  const { lines, pool, width: W, top, height: h, scrollTop: st, viewport: vh, still } = o;
  SL = W < 720 ? 6 : 12;
  const m = still ? 0 : 1,
    t = o.t * m,
    // the wave is worked out every 12px and joined with straight runs (every 6px on a narrow page)
    nb = Math.ceil((W + 24) / SL) + 2,
    NQ = Math.ceil((W + 24) / FS),
    lo = (still ? top : st) - REACH,
    hi = (still ? top + h : st + vh) + REACH;
  if (Y.length !== nb) {
    Y = new Float32Array(nb);
    V = new Float32Array(nb);
  }
  g.clearRect(0, 0, W, h);
  for (const l of lines) {
    if (l.y < lo || l.y > hi) continue;
    // settle: a line rides high as it enters the screen and sinks to rest as it travels up
    const p = Math.max(0, Math.min(1, (vh - (l.y - st)) / (vh * 0.6))),
      base = l.y - top - (1 - p) * LIFT * m;
    for (let b = 0; b < nb; b++) {
      const u = (-12 + b * SL) / W;
      sample(l, u, t, out);
      Y[b] = base - (out[0] as number);
      // pressure: heavier on the left and on a crest
      V[b] = l.weight * (0.55 + 0.75 * (1 - u)) * (out[1] as number);
    }
    // the sheet of paper below this line hides what is behind it
    g.beginPath();
    for (let b = 0; b < nb; b++) g.lineTo(-12 + b * SL, Y[b] as number);
    g.lineTo(W + 12, h);
    g.lineTo(-12, h);
    g.closePath();
    g.globalAlpha = 1;
    g.fillStyle = o.paper;
    g.fill();
    // bend the strokes to the wave: every outline point rides the wave and is scaled by the pressure there
    const qa = l.q0,
      qb = qa + NQ;
    g.beginPath();
    for (const sb of pool[l.strip] as Stroke[]) {
      const a = Math.max(sb.q0, qa),
        z = Math.min(sb.q1, qb);
      if (z - a < 2) continue;
      g.moveTo((a - qa) * FS - 12, at(a - qa, sb.top[a - sb.q0]));
      for (let q = a + 1; q <= z; q++) g.lineTo((q - qa) * FS - 12, at(q - qa, sb.top[q - sb.q0]));
      for (let q = z; q >= a; q--) g.lineTo((q - qa) * FS - 12, at(q - qa, sb.bot[q - sb.q0]));
      g.closePath();
    }
    g.globalAlpha = l.alpha;
    g.fillStyle = o.ink;
    g.fill();
  }
}

/** The wave at brush sample `i`, joined by a straight run, plus edge offset `e` scaled by the pressure there. */
function at(i: number, e: number | undefined): number {
  const xi = (i * FS) / SL,
    b = xi | 0,
    f = xi - b,
    y0 = Y[b] as number,
    v0 = V[b] as number;
  return (
    y0 + ((Y[b + 1] as number) - y0) * f + (v0 + ((V[b + 1] as number) - v0) * f) * (e as number)
  );
}
