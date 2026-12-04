/**
 * TEST-ONLY FIXTURE. A verbatim copy, for comparison, of the line maths in the
 * approved reference prototype:
 * `docs/superpowers/specs/2026-12-04-design-system-overhaul-reference.html`
 * (the first `<script>`: `hash`, `noise`, `envAt`, `makePool`, the line loop of
 * `layout()` and the wave block of `draw()`).
 *
 * Only the DOM plumbing is replaced, never the maths:
 * - `W` and the motion setting are arguments, and `plies` come from plain boxes
 *   instead of the DOM (`ib`, `uL`, `over`, `rest`).
 * - `yEnd` is an argument (the reference derives it from the last ply's height).
 * - The wave expression inside `draw()` has no function of its own. It is
 *   extracted here as `referenceRise` without changing it: it returns the
 *   quantity `l.amp * env * (l.s0 + l.tr * sea)` that `draw()` subtracts from `base`.
 * - The ink pressure's wave part, `(0.7 + 0.9 * c * Math.min(1, env))` from line 513 of
 *   the reference (`V[b]`), is copied verbatim as `referencePressure`. The other factors of
 *   `V[b]` (`l.wk * (0.55 + 0.75 * (1 - u))`) belong to the runtime and are not compared.
 * - `window.__K` and `window.__H` are replaced by their defaults, 0.3 and 0.5.
 *
 * The reference uses no `Math.random` in these paths.
 */
/* eslint-disable */
// @ts-nocheck
const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x) => {
  const i = Math.floor(x),
    f = x - i,
    u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
const clamp = (v) => Math.max(0, Math.min(1, v));
const REST = 8;
const OVER = 10;
const DEPTH = 0.3;
const HERO = 0.5;
const LIFT = 6;
const FS = 2.5;
const POOL = 15,
  SPARE = 600;
const envAt = (u) =>
  0.3 + 0.8 * Math.exp(-Math.pow(u / 0.7, 2)) + 0.5 * Math.exp(-Math.pow(u / 0.3, 2));

/** `makePool` of the reference, returning the pool for width `W`. */
export function referencePool(W) {
  let pool = [];
  const SW = W + 24 + SPARE,
    QN = Math.floor(SW / FS);
  pool = [];
  for (let k = 0; k < POOL; k++) {
    const sd = 11 + k * 53.7,
      subs = [];
    // the course of the tool: a slow wander and a slight wobble
    const cy = (x) =>
      (noise(x / 150 + sd * 1.9) - 0.5) * 2 + (noise(x / 12 + sd * 3.7) - 0.5) * 0.8;
    for (let x = -60 - 200 * hash(sd), n = 0; x < SW; n++) {
      const len = 150 + 330 * hash(sd + n * 3.1),
        r = hash(sd + n * 9.1);
      // parts of a stroke: [from, to, low edge, high edge, thins to its own end]. Edges run -1..1 across the width.
      let parts = [[0, 1, -1, 1, 0]];
      if (hash(sd + n * 5.9) < 0.31) {
        const sp = 0.48 + 0.2 * hash(sd + n * 2.7),
          end = (i) => sp + (1 - sp) * (0.4 + 0.6 * hash(sd + n * 6.1 + i * 3.3));
        const m = 0.1 * (hash(sd + n * 8.9) - 0.5);
        parts = [
          [0, sp + 0.03, -1, 1, 0],
          [sp, end(0), -1, -0.42 + m, 1],
          [sp, end(1), -0.16 + m, 0.3 + m, 1],
          [sp, end(2), 0.56 + m, 1, 1],
        ];
      }
      for (const [t0, t1, lo, hi, own] of parts) {
        const q0 = Math.max(0, Math.ceil((x + t0 * len) / FS)),
          q1 = Math.min(QN, Math.floor((x + t1 * len) / FS));
        if (q1 - q0 < 2) continue;
        const top = new Float32Array(q1 - q0 + 1),
          bot = new Float32Array(q1 - q0 + 1);
        for (let q = q0; q <= q1; q++) {
          const px = q * FS,
            t = (px - x) / len,
            tp = Math.sqrt(clamp(Math.min(t / 0.04, (1 - t) / 0.28)));
          const hw = 0.74 * (0.3 + 1.35 * noise(px / 44 + sd * 9.7)) * tp;
          const thin = own ? Math.sqrt(clamp((t1 - t) / (t1 - t0) / 0.6)) : 1;
          const mid = (lo + hi) / 2,
            half = ((hi - lo) / 2) * thin,
            ro = (0.275 * hw + 0.147 * tp) * (own ? 0.5 : 1),
            c = cy(px);
          top[q - q0] =
            c +
            hw * (mid - half) +
            (noise(px / 2.6 + sd * 7.1 + lo * 31) - 0.5) * ro +
            (noise(px / 13 + sd * 2.2) - 0.5) * 0.32 * tp;
          bot[q - q0] =
            c +
            hw * (mid + half) +
            (noise(px / 2.9 + sd * 8.3 + 50 + hi * 17) - 0.5) * ro +
            (noise(px / 15 + sd * 4.4 + 9) - 0.5) * 0.32 * tp;
        }
        subs.push({ q0, q1, top, bot });
      }
      // Strokes meet end to end, or leave a small gap.
      x += len + (r < 0.3 ? 6 + 20 * hash(sd + n * 1.7) : -8 - 8 * r);
    }
    pool.push(subs);
  }
  return pool;
}

/**
 * The line loop of the reference `layout()`. `boxes[0]` is the title (the
 * reference's `plies[0]`), the rest are cards. Returns the plies, each with its `lines`.
 */
export function referenceLayout(W, boxes, yEnd, still) {
  const plies = boxes.map((b) => ({
    ib: b.inkBottom,
    uL: Math.max(0, b.left / W),
    over: b.over || OVER,
    rest: b.rest || REST,
  }));
  const depth = still ? 1 : DEPTH;
  const p0 = plies[0],
    last = plies.length - 1,
    y0 = p0.ib + p0.rest;
  plies.forEach((pl) => {
    pl.lines = [];
  });
  for (let y = y0, j = 0, k = 1; y < yEnd; j++) {
    const e = Math.exp(-Math.max(0, y - y0) / 95 / 2.2);
    // The sea rises from the foot of the name: its first lines cover no more than `over` of the name.
    const rise = (y - p0.ib + p0.over - LIFT) / ((still ? 1 : HERO) * 1.3 * envAt(p0.uL));
    // On a narrow page the swells are shorter, so they stand lower too. Otherwise their faces turn into cliffs.
    const amp = Math.min(
      (22 + 42 * e) * (0.95 + 0.1 * hash(j * 7.7)) * Math.min(1, Math.pow(W / 720, 0.75)),
      rise,
    );
    // A card is a sheet in the stack. A line passes in front of it if a crest of `depth` times its full height,
    // where the card stands, covers no more than `over` of the card's lowest thing. Every other line passes
    // behind it. The line itself is never changed.
    while (
      k < last &&
      y - depth * 1.3 * amp * envAt(plies[k].uL) - LIFT >= plies[k].ib - plies[k].over
    )
      k++;
    plies[k].lines.push({
      y,
      amp,
      a: Math.min(1, 0.74 + 0.26 * e),
      ph: (hash(j * 3.3) - 0.5) * 0.22,
      wk: (1.15 + 0.55 * e) / 1.6,
      // s0: the part of a line's height that always stands. tr scales the moving water so the whole never passes 1.3.
      // Near the top less stands and more moves, so the water swings both above and below its rest: bigger waves, same ceiling.
      s0: 0.4 - 0.1 * e,
      tr: (0.9 + 0.1 * e) / 1.152,
      sk: 0.6 * e,
      strip: j % POOL,
      q0: Math.floor((hash(j * 5.1) * SPARE) / FS),
    });
    y += 25 - 16 * e;
  }
  return plies;
}

/**
 * The wave block of the reference `draw()` for one line `l` at `u` and time `t`
 * (seconds), with motion scale `m`. Returns what `draw()` subtracts from `base`.
 */
export function referenceRise(l, u, t, m) {
  const env = envAt(u);
  const th = 6.2832 * (u * 1.2 - t * 0.02 * m - l.y * 0.0021) + l.ph;
  const c = Math.pow(0.5 + 0.5 * Math.sin(th - l.sk * Math.sin(th)), 2);
  const c2 = Math.pow(
    0.5 + 0.5 * Math.sin(6.2832 * (u * 2.7 - t * 0.031 * m + l.y * 0.0037) + 1.3),
    2,
  );
  const c3 = Math.pow(
    0.5 + 0.5 * Math.sin(6.2832 * (u * 4.3 - t * 0.047 * m - l.y * 0.006) + 4.1),
    2,
  );
  const sea =
    0.6 * (2 * c - 1) +
    0.28 * (2 * c2 - 1) +
    0.17 * (1 + 0.6 * Math.exp(-Math.pow(u / 0.3, 2))) * (2 * c3 - 1);
  return l.amp * env * (l.s0 + l.tr * sea);
}

/** The wave part of the reference's `V[b]` pressure, for one line `l` at `u`, time `t` and motion scale `m`. */
export function referencePressure(l, u, t, m) {
  const env = envAt(u);
  const th = 6.2832 * (u * 1.2 - t * 0.02 * m - l.y * 0.0021) + l.ph;
  const c = Math.pow(0.5 + 0.5 * Math.sin(th - l.sk * Math.sin(th)), 2);
  return 0.7 + 0.9 * c * Math.min(1, env);
}
