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
/**
 * How far below its wave a line's ink may sit, in px, with room to spare: the
 * pressure is at most 2.24 and a stroke's lower edge at most 3.02 (6.75px).
 */
export const FOOT = 8;

/**
 * Scratch shared by every call: the wave (`Y`) and its pressure (`V`) every
 * `SL` px; the same joined by straight runs at every brush sample (`P`, `Q`);
 * and one `sample`.
 */
let Y = new Float32Array(0),
  V = Y,
  P = new Float64Array(0),
  Q = P;
const out = new Float64Array(2);

/**
 * What {@link drawPly} needs to draw one canvas.
 *
 * @example
 * const o: DrawOptions = { lines, pool, width: 1280, top: 900, height: 1600, under: 880, t: 12.3,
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
  /**
   * Page y of the foot of all that lies behind this canvas: the plies before
   * its own, and their lines. Every sheet of paper reaches at least this far.
   */
  under: number;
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
 * A line's sheet of paper stops where there is nothing left for it to hide:
 * below `under` and below the ink of the lines drawn before it. The page
 * behind is paper already, so the picture is the same as a sheet that runs to
 * the canvas's foot, and the fill is a narrow band, not most of the canvas.
 * Filling to the foot cost a screen of pixels for every line, every frame.
 *
 * @param g The canvas's 2D context, with its transform set.
 * @param o What to draw; see {@link DrawOptions}.
 * @example
 * g.setTransform(dpr, 0, 0, dpr, 0, 0);
 * drawPly(g, { lines, pool, width, top, height, under, t: ms / 1000, scrollTop, viewport,
 *   still: false, paper, ink });
 */
export function drawPly(
  g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  o: DrawOptions,
): void {
  const { lines, pool, width: W, top, height: h, scrollTop: st, viewport: vh, still } = o;
  const SL = W < 720 ? 6 : 12,
    m = still ? 0 : 1,
    t = o.t * m,
    // the wave is worked out every 12px and joined with straight runs (every 6px on a narrow page)
    nb = Math.ceil((W + 24) / SL) + 2,
    NQ = Math.ceil((W + 24) / FS),
    lo = (still ? top : st) - REACH,
    hi = (still ? top + h : st + vh) + REACH;
  if (Y.length !== nb || P.length !== NQ + 1) {
    Y = new Float32Array(nb);
    V = new Float32Array(nb);
    P = new Float64Array(NQ + 1);
    Q = new Float64Array(NQ + 1);
  }
  g.clearRect(0, 0, W, h);
  // the lowest thing a sheet must hide so far, in canvas px: what lies behind, then each line's ink
  let low = o.under - top;
  for (const l of lines) {
    if (l.y < lo || l.y > hi) continue;
    // settle: a line rides high as it enters the screen and sinks to rest as it travels up
    const p = Math.max(0, Math.min(1, (vh - (l.y - st)) / (vh * 0.6))),
      base = l.y - top - (1 - p) * LIFT * m;
    for (let b = 0; b < nb; b++) {
      const u = (-12 + b * SL) / W;
      sample(l, u, t, out);
      const y = base - (out[0] as number);
      Y[b] = y;
      if (y + FOOT > low) low = y + FOOT;
      // pressure: heavier on the left and on a crest
      V[b] = l.weight * (0.55 + 0.75 * (1 - u)) * (out[1] as number);
    }
    // the sheet of paper below this line hides what is behind it, as far down as there is any
    g.beginPath();
    for (let b = 0; b < nb; b++) g.lineTo(-12 + b * SL, Y[b] as number);
    const foot = Math.min(h, low);
    g.lineTo(W + 12, foot);
    g.lineTo(-12, foot);
    g.closePath();
    g.globalAlpha = 1;
    g.fillStyle = o.paper;
    g.fill();
    // join the wave by straight runs at every brush sample, once per line rather than per point
    for (let i = 0; i <= NQ; i++) {
      const xi = (i * FS) / SL,
        b = xi | 0,
        f = xi - b,
        y0 = Y[b] as number,
        v0 = V[b] as number;
      P[i] = y0 + ((Y[b + 1] as number) - y0) * f;
      Q[i] = v0 + ((V[b + 1] as number) - v0) * f;
    }
    // bend the strokes to the wave: every outline point rides the wave and is scaled by the pressure there
    const qa = l.q0,
      qb = qa + NQ;
    g.beginPath();
    for (const sb of pool[l.strip] as Stroke[]) {
      const a = Math.max(sb.q0, qa),
        z = Math.min(sb.q1, qb),
        { top: et, bot: eb } = sb,
        d = sb.q0 - qa;
      if (z - a < 2) continue;
      // i counts brush samples from the canvas's left edge; i - d indexes the stroke's own outline
      let i = a - qa;
      g.moveTo(i * FS - 12, (P[i] as number) + (Q[i] as number) * (et[i - d] as number));
      for (i++; i <= z - qa; i++)
        g.lineTo(i * FS - 12, (P[i] as number) + (Q[i] as number) * (et[i - d] as number));
      for (i--; i >= a - qa; i--)
        g.lineTo(i * FS - 12, (P[i] as number) + (Q[i] as number) * (eb[i - d] as number));
      g.closePath();
    }
    g.globalAlpha = l.alpha;
    g.fillStyle = o.ink;
    g.fill();
  }
}
