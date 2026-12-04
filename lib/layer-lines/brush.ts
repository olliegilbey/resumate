/**
 * The hand of the layer lines: a pool of pre-drawn ink strokes.
 *
 * Pure maths, no DOM. Ported from the approved reference prototype
 * (`docs/superpowers/specs/2026-12-04-design-system-overhaul-reference.html`,
 * `makePool`). Every constant and the order of operations are the reference's.
 */
/* eslint-disable functional/no-let, functional/immutable-data -- verbatim port of the approved reference; the loops mutate by design */

/** Sample spacing of a stroke outline, in px. */
export const FS = 2.5;
/** Number of runs of strokes in the pool. */
export const POOL = 15;
/** Extra width every run is drawn past the page, in px, so a line can start anywhere along it. */
export const SPARE = 600;

/**
 * One stroke outline, sampled every `FS` px from sample `q0` to `q1`.
 * `top` and `bot` are the two rough edges, as offsets from the line's course.
 *
 * @example
 * const s = makePool(1280)[0][0];
 * s.top.length === s.q1 - s.q0 + 1; // true
 */
export interface Stroke {
  q0: number;
  q1: number;
  top: Float32Array;
  bot: Float32Array;
}

/**
 * Deterministic pseudo-random number in [0, 1) from a number.
 *
 * @example
 * hash(1) === hash(1); // true
 */
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Smooth value noise in [0, 1): `hash` at whole numbers, eased in between.
 */
const noise = (x: number): number => {
  const i = Math.floor(x),
    f = x - i,
    u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Work out the brush: `POOL` runs of strokes wide enough for a page of `width` px.
 *
 * Each stroke is thin at the start, swells with pressure, has a long tail and
 * two rough edges. About one stroke in three runs dry: toward its tail the ink
 * splits into three streaks (sub-strokes sharing a start). Deterministic: the
 * same width always gives the same arrays.
 *
 * @example
 * const pool = makePool(1280);
 * pool.length; // 15
 */
export function makePool(width: number): Stroke[][] {
  const SW = width + 24 + SPARE,
    QN = Math.floor(SW / FS),
    pool: Stroke[][] = [];
  for (let k = 0; k < POOL; k++) {
    const sd = 11 + k * 53.7,
      subs: Stroke[] = [];
    // the course of the tool: a slow wander and a slight wobble
    const cy = (x: number) =>
      (noise(x / 150 + sd * 1.9) - 0.5) * 2 + (noise(x / 12 + sd * 3.7) - 0.5) * 0.8;
    for (let x = -60 - 200 * hash(sd), n = 0; x < SW; n++) {
      const len = 150 + 330 * hash(sd + n * 3.1),
        r = hash(sd + n * 9.1);
      // parts of a stroke: [from, to, low edge, high edge, thins to its own end]. Edges run -1..1 across the width.
      let parts: [number, number, number, number, number][] = [[0, 1, -1, 1, 0]];
      if (hash(sd + n * 5.9) < 0.31) {
        const sp = 0.48 + 0.2 * hash(sd + n * 2.7),
          end = (i: number) => sp + (1 - sp) * (0.4 + 0.6 * hash(sd + n * 6.1 + i * 3.3));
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
