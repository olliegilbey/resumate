import { describe, expect, it } from "vitest";
import { assignPlies, buildLines, rise, type Box } from "../field";
import { makePool } from "../brush";
import { referenceLayout, referencePool, referenceRise } from "./reference-fixture";

/** The reference's ply, as `referenceLayout` returns it. */
interface RefPly {
  lines: Parameters<typeof referenceRise>[0][];
}

const title: Box = { left: 40, inkBottom: 180, over: 34, rest: 22 };
const cards: Box[] = [
  { left: 20, inkBottom: 520, over: 10 },
  { left: 300, inkBottom: 860, over: 5 },
  { left: 0, inkBottom: 1180, over: 10 },
  { left: 180, inkBottom: 1500, over: 5 },
  { left: 90, inkBottom: 1830, over: 10 },
  { left: 250, inkBottom: 2200, over: 4 },
];
const yEnd = 2230;
const us = Array.from({ length: 20 }, (_, i) => i / 19);
const ts = [0, 1.7, 33.3, 600, 4321.9];

describe("golden: agrees with the reference prototype", () => {
  for (const width of [390, 720, 1422])
    for (const still of [false, true])
      it(`matches at width ${width}, still ${still}`, () => {
        const ref: RefPly[] = referenceLayout(width, [title, ...cards], yEnd, still);
        const lines = buildLines({ width, title, yEnd, still });
        const refLines = ref.flatMap((p) => p.lines);
        const refPly = ref.flatMap((p, k) => p.lines.map(() => k));
        expect(lines).toHaveLength(refLines.length);

        const plies = assignPlies(lines, cards, width, still);
        const m = still ? 0 : 1;
        lines.forEach((l, i) => {
          const r = refLines[i];
          expect(l.y).toBeCloseTo(r.y, 9);
          expect(l.amp).toBeCloseTo(r.amp, 9);
          expect(l.alpha).toBeCloseTo(r.a, 9);
          expect(l.phase).toBeCloseTo(r.ph, 9);
          expect(l.weight).toBeCloseTo(r.wk, 9);
          expect(l.s0).toBeCloseTo(r.s0, 9);
          expect(l.tr).toBeCloseTo(r.tr, 9);
          expect(l.skew).toBeCloseTo(r.sk, 9);
          expect(l.strip).toBe(r.strip);
          expect(l.q0).toBe(r.q0);
          expect(plies[i]).toBe(refPly[i]);
          for (const u of us)
            for (const t of ts)
              expect(Math.abs(rise(l, u, t * m) - referenceRise(r, u, t, m))).toBeLessThan(1e-9);
        });
      });

  it("also agrees when motion is on, for the same t", () => {
    const r = (referenceLayout(1422, [title, ...cards], yEnd, false) as RefPly[])[1]!.lines[0];
    const l = buildLines({ width: 1422, title, yEnd, still: false })[0]!;
    expect(rise(l, 0.3, 12)).toBeCloseTo(referenceRise(r, 0.3, 12, 1), 9);
  });

  for (const width of [390, 720, 1422])
    it(`makePool matches at width ${width}`, () => {
      const a = makePool(width),
        b = referencePool(width);
      expect(a).toHaveLength(b.length);
      a.forEach((run, k) => expect(run).toEqual(b[k]));
    });
});
