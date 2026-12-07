/**
 * The field of layer lines: where every line stands, how high it rides, and
 * which card it passes in front of.
 *
 * Pure maths, no DOM. Units are page pixels and seconds. Ported from the
 * approved reference prototype
 * (`docs/superpowers/specs/2026-12-04-design-system-overhaul-reference.html`,
 * `envAt`, `layout()` and `draw()`). Every constant and the order of operations
 * are the reference's, but for `WASH`.
 */
/* eslint-disable functional/no-let, functional/immutable-data -- verbatim port of the approved reference; the loops mutate by design */
import { FS, POOL, SPARE, hash } from "./brush";

/**
 * Where the first line sits under a title that gives no `rest`, in px. The
 * runtime applies the fallback as the reference does (`Number(ds.rest) || REST`),
 * so the pure functions take `Box.rest` as given.
 */
export const REST = 8;
/**
 * The most a crest may cover of the lowest thing on a card, in px: the default
 * for `Box.over`. The runtime applies it as the reference does
 * (`Number(ds.over) || OVER`), so the pure functions take `Box.over` as given.
 *
 * @public
 */
export const OVER = 10;
/** How high a line rides as it enters the screen, in px. */
export const LIFT = 6;
/** How deep a card sits in the water: 1 keeps every crest off it, 0 leaves the water free. */
export const DEPTH = 0.3;
/**
 * The most of a crest's full height that may wash over a card, past its limit,
 * in px. `DEPTH` lets seven tenths of a crest over, which is a few px for most
 * lines and 50px for the tallest: near the title, at the left edge, on a page
 * about 530px wide. With this the first line in front of a card covers no more
 * than `over + WASH - LIFT` of it, 28px of a button, on any page. Not in the
 * reference: its page was measured at three widths, where 27px was the most.
 */
export const WASH = 24;
/** The same dial for the title: how far its first lines are held back. */
export const HERO = 0.5;

/**
 * A card, or the title: where its ink ends and how much of it a crest may cover.
 *
 * @example
 * const card: Box = { left: 120, inkBottom: 860, over: 10 };
 * const title: Box = { left: 24, inkBottom: 180, over: 34, rest: 22 };
 */
export interface Box {
  /** Left edge, in page px. */
  left: number;
  /**
   * Page y where the ink of the card's lowest element ends: the border-box
   * bottom, minus the bottom padding and border, minus `data-ink`.
   */
  inkBottom: number;
  /** The most a crest may cover of the box's lowest thing, in px. */
  over: number;
  /** Title only: where the first line sits under `inkBottom`. */
  rest?: number;
}

/**
 * One line of the field. `y` is its rest; the other fields shape its wave and its ink.
 *
 * @example
 * const [first] = buildLines({ width: 1280, title, yEnd: 2400, still: false });
 * first.y; // title.inkBottom + 22
 */
export interface Line {
  y: number;
  /** Full height of its crests, in px. */
  amp: number;
  /** Ink opacity. */
  alpha: number;
  /** Small shift of the longest swell, so lines do not crest together. */
  phase: number;
  /** Ink pressure. */
  weight: number;
  /** The part of the height that always stands. */
  s0: number;
  /** Scale of the moving water. */
  tr: number;
  /** How far the longest swell leans forward. */
  skew: number;
  /** Which run of the brush draws it. */
  strip: number;
  /** Where along the run it starts, in samples. */
  q0: number;
}

/**
 * How tall the water stands at `u` (0 left, 1 right): 1.6 at the left edge,
 * about a quarter of that at the right.
 *
 * @example
 * envAt(0); // 1.6
 */
export const envAt = (u: number): number =>
  0.3 + 0.8 * Math.exp(-Math.pow(u / 0.7, 2)) + 0.5 * Math.exp(-Math.pow(u / 0.3, 2));

/** A box's left edge as a fraction of the page width. */
const uOf = (b: Box, width: number) => Math.max(0, b.left / width);

/**
 * Build the one field of lines, from the foot of the title down to `yEnd`.
 * The field does not know where the cards are.
 *
 * @param o.width Page width in px.
 * @param o.title The title box.
 * @param o.yEnd Page y where the lines stop.
 * @param o.still With reduced motion the title's dial is 1.
 * @example
 * const lines = buildLines({ width: 1280, title, yEnd: 2400, still: false });
 */
export function buildLines(o: { width: number; title: Box; yEnd: number; still: boolean }): Line[] {
  const { width, title, yEnd, still } = o,
    lines: Line[] = [],
    y0 = title.inkBottom + (title.rest || REST),
    uTitle = uOf(title, width),
    // On a narrow page the swells are shorter, so they stand lower too.
    narrow = Math.min(1, Math.pow(width / 720, 0.75));
  for (let y = y0, j = 0; y < yEnd; j++) {
    const e = Math.exp(-Math.max(0, y - y0) / 95 / 2.2);
    // The sea rises from the foot of the title: its first lines cover no more than `over` of it.
    const hold =
      (y - title.inkBottom + title.over - LIFT) / ((still ? 1 : HERO) * 1.3 * envAt(uTitle));
    const amp = Math.min((22 + 42 * e) * (0.95 + 0.1 * hash(j * 7.7)) * narrow, hold);
    lines.push({
      y,
      amp,
      alpha: Math.min(1, 0.74 + 0.26 * e),
      phase: (hash(j * 3.3) - 0.5) * 0.22,
      weight: (1.15 + 0.55 * e) / 1.6,
      // s0: the part of a line's height that always stands. tr scales the moving water so the whole never passes 1.3.
      s0: 0.4 - 0.1 * e,
      tr: (0.9 + 0.1 * e) / 1.152,
      skew: 0.6 * e,
      strip: j % POOL,
      q0: Math.floor((hash(j * 5.1) * SPARE) / FS),
    });
    y += 25 - 16 * e;
  }
  return lines;
}

/** Scratch for `rise`, so the wrapper allocates nothing. */
const scratch = new Float64Array(2);

/**
 * Work out the wave of `line` at `u` (0 left, 1 right) and time `t`, for the
 * draw loop, in one pass with no allocation. Writes `out[0]`, the height of
 * the line above its rest in px (what `rise` returns; never more than
 * 1.3 * amp * envAt(u)), and `out[1]`, the wave's part of the ink pressure,
 * `0.7 + 0.9 * c * min(1, env)` (the runtime multiplies in the rest of it).
 * Three trains of swell, each with sharp crests and round troughs.
 *
 * `t` is seconds already multiplied by the motion scale m (0 still, 1 moving).
 *
 * @example
 * const out = new Float64Array(2);
 * sample(line, 0.5, 12.3, out);
 * const y = line.y - out[0], pressure = line.weight * out[1];
 */
export function sample(line: Line, u: number, t: number, out: Float64Array): void {
  const th = 6.2832 * (u * 1.2 - t * 0.02 - line.y * 0.0021) + line.phase;
  const c = Math.pow(0.5 + 0.5 * Math.sin(th - line.skew * Math.sin(th)), 2);
  const c2 = Math.pow(
    0.5 + 0.5 * Math.sin(6.2832 * (u * 2.7 - t * 0.031 + line.y * 0.0037) + 1.3),
    2,
  );
  const c3 = Math.pow(
    0.5 + 0.5 * Math.sin(6.2832 * (u * 4.3 - t * 0.047 - line.y * 0.006) + 4.1),
    2,
  );
  const sea =
    0.6 * (2 * c - 1) +
    0.28 * (2 * c2 - 1) +
    0.17 * (1 + 0.6 * Math.exp(-Math.pow(u / 0.3, 2))) * (2 * c3 - 1);
  const env = envAt(u);
  out[0] = line.amp * env * (line.s0 + line.tr * sea);
  out[1] = 0.7 + 0.9 * c * Math.min(1, env);
}

/**
 * Height of the line above its rest at `u` (0 left, 1 right) and time `t`, in
 * px. Never more than 1.3 * amp * envAt(u). `t` is seconds already multiplied
 * by the motion scale m (0 still, 1 moving). See `sample` for the draw loop.
 *
 * @example
 * const y = line.y - rise(line, 0.5, 12.3);
 */
export function rise(line: Line, u: number, t: number): number {
  sample(line, u, t, scratch);
  return scratch[0] as number;
}

/**
 * For each line, the index of the ply whose canvas draws it: 1 + the number
 * of cards it passes in front of. Ply 0 is the title; ply `k` is `cards[k - 1]`.
 * A line passes in front of a card if a crest of DEPTH (1 when still) times its
 * full height, at the card's left edge, covers no more than the card's limit,
 * and its full height covers no more than WASH past that.
 * The last card is never passed, so the caller passes the page's tail ply as
 * the last card (that is why lines still pass in front of the footer). With no
 * cards every line gets ply 1. Lines are in order down the page.
 *
 * @param wash The cap on a full crest past the limit; `Infinity` gives the reference's rule.
 * @example
 * const plies = assignPlies(lines, cards, 1280, false); // e.g. [1, 1, 2, 2, 3]
 */
export function assignPlies(
  lines: readonly Line[],
  cards: readonly Box[],
  width: number,
  still: boolean,
  wash = WASH,
): number[] {
  const depth = still ? 1 : DEPTH;
  let k = 1;
  return lines.map((l) => {
    // plies[k] in the reference is cards[k - 1]; the last card is never tested
    for (; k < cards.length; k++) {
      const c = cards[k - 1] as Box,
        // the line's full height at the card's left edge, where the water stands tallest on it
        crest = 1.3 * l.amp * envAt(uOf(c, width));
      if (l.y - Math.max(depth * crest, crest - wash) - LIFT < c.inkBottom - c.over) break;
    }
    return k;
  });
}
