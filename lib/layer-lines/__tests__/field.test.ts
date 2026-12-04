/* eslint-disable functional/no-let -- seeded test loops mutate by design */
import { describe, expect, it } from "vitest";
import { DEPTH, HERO, LIFT, REST, assignPlies, buildLines, envAt, rise } from "../field";
import { mulberry32, randomLayout, type Layout } from "./layouts";

const RUNS = 200;
/** Run `fn` on `RUNS` seeded random layouts, or on every `every`th one for the heavy checks. */
const forLayouts = (fn: (l: Layout, still: boolean) => void, every = 1) => {
  const rand = mulberry32(7);
  for (let i = 0; i < RUNS; i++) {
    const layout = randomLayout(rand);
    if (i % every === 0) fn(layout, i % 2 === 0);
  }
};
const build = (l: Layout, still: boolean, width = l.width, yEnd = l.yEnd) =>
  buildLines({ width, title: l.title, yEnd, still });
const uOf = (left: number, width: number) => Math.max(0, left / width);

describe("layer-line field", () => {
  it("is one field: cards do not change any line", () => {
    forLayouts((l, still) => {
      const lines = build(l, still);
      const before = structuredClone(lines);
      assignPlies(lines, l.cards, l.width, still);
      expect(lines).toEqual(before);
      // buildLines takes no cards, so the same inputs give the same field however the cards fall
      expect(build(l, still)).toEqual(before);
    });
  });

  it("never passes its ceiling", () => {
    forLayouts((l, still) => {
      // worst excess over the ceiling across every line, 50 values of u and 50 of t
      let worst = -Infinity;
      for (const line of build(l, still)) {
        // the exact ceiling: the most the wave can reach is s0 + tr * 1.152 of amp * env
        expect(line.s0 + line.tr * 1.152).toBeLessThanOrEqual(1.3 + 1e-12);
        for (let a = 0; a < 50; a++)
          for (let b = 0; b < 50; b++) {
            const u = a / 49;
            worst = Math.max(worst, rise(line, u, b * 37.3) - 1.3 * line.amp * envAt(u));
          }
      }
      expect(worst).toBeLessThanOrEqual(1e-6);
    }, 10); // 20 of the 200 layouts: 2,500 samples per line is heavy
  });

  it("stands tallest on the left and at the top", () => {
    expect(envAt(0)).toBeCloseTo(1.6, 5);
    expect(envAt(1)).toBeCloseTo(0.404, 2);
    forLayouts((l, still) => {
      const y0 = l.title.inkBottom + (l.title.rest ?? REST);
      const lines = build(l, still, l.width, y0 + 800);
      const free = lines.find((x) => x.y - y0 >= 100)!;
      expect(free.amp).toBeGreaterThan(lines.at(-1)!.amp);
    });
  });

  it("is lower on a narrow page", () => {
    forLayouts((l, still) => {
      const y0 = l.title.inkBottom + (l.title.rest ?? REST);
      const wide = build(l, still, 720, y0 + 700),
        narrow = build(l, still, 390, y0 + 700);
      expect(narrow).toHaveLength(wide.length);
      let past = 0;
      wide.forEach((w, i) => {
        // past the title's hold the height is the free one
        if (w.y - y0 < 200) return;
        past++;
        expect(narrow[i]!.amp).toBeCloseTo(w.amp * (390 / 720) ** 0.75, 6);
      });
      expect(past).toBeGreaterThan(10);
    });
  });

  it("with motion off, no line in front of a card covers past its limit", () => {
    let checked = 0;
    forLayouts((l) => {
      const lines = build(l, true);
      const plies = assignPlies(lines, l.cards, l.width, true);
      let worst = Infinity; // smallest margin between a front line's crest and the card's limit
      l.cards.forEach((card, k) => {
        const u0 = uOf(card.left, l.width);
        lines.forEach((line, i) => {
          if (plies[i]! <= k + 1) return;
          for (let s = 0; s <= 20; s++) {
            const u = u0 + ((1 - u0) * s) / 20;
            worst = Math.min(worst, line.y - rise(line, u, 0) - (card.inkBottom - card.over));
            checked++;
          }
        });
      });
      expect(worst).toBeGreaterThanOrEqual(0);
    });
    expect(checked).toBeGreaterThan(1000);
  });

  it("with motion on, sits the first front line where DEPTH says", () => {
    let checked = 0;
    forLayouts((l) => {
      const lines = build(l, false);
      const plies = assignPlies(lines, l.cards, l.width, false);
      const clear = (i: number, k: number) =>
        lines[i]!.y - DEPTH * 1.3 * lines[i]!.amp * envAt(uOf(l.cards[k]!.left, l.width)) - LIFT >=
        l.cards[k]!.inkBottom - l.cards[k]!.over;
      for (let k = 0; k < l.cards.length - 1; k++) {
        const first = plies.findIndex((p) => p > k + 1);
        if (first < 0) continue;
        expect(clear(first, k)).toBe(true);
        // the line before it stopped at this card, so it did not clear it
        if (first > 0 && plies[first - 1] === k + 1) {
          expect(clear(first - 1, k)).toBe(false);
          checked++;
        }
      }
    });
    expect(checked).toBeGreaterThan(100);
  });

  it("holds the first lines under the title by HERO, and by 1 when still", () => {
    forLayouts((l, still) => {
      const lines = build(l, still);
      const dial = still ? 1 : HERO;
      const env = envAt(uOf(l.title.left, l.width));
      // every line is held; the first is held hardest
      for (const line of lines)
        expect(line.amp).toBeLessThanOrEqual(
          (line.y - l.title.inkBottom + l.title.over - LIFT) / (dial * 1.3 * env) + 1e-9,
        );
      const first = (l.title.rest ?? REST) + l.title.over - LIFT;
      expect(lines[0]!.amp).toBeLessThanOrEqual(first / (dial * 1.3 * env) + 1e-9);
    });
  });

  it("steps down the page without gaps", () => {
    forLayouts((l, still) => {
      const lines = build(l, still);
      for (let i = 1; i < lines.length; i++) {
        const d = lines[i]!.y - lines[i - 1]!.y;
        expect(d).toBeGreaterThanOrEqual(9);
        expect(d).toBeLessThanOrEqual(25);
      }
      expect(l.yEnd - lines.at(-1)!.y).toBeLessThanOrEqual(25);
      expect(lines.at(-1)!.y).toBeLessThan(l.yEnd);
    });
  });
});
