/* eslint-disable functional/no-let -- seeded test loops mutate by design */
import { describe, expect, it } from "vitest";
import { POOL, makePool } from "../brush";

describe("brush pool", () => {
  const pool = makePool(1280);

  it("has one run per strip", () => {
    expect(pool).toHaveLength(POOL);
    for (const run of pool) expect(run.length).toBeGreaterThan(0);
  });

  it("gives every stroke at least two samples and edges of equal length", () => {
    for (const run of pool)
      for (const s of run) {
        expect(s.q1 - s.q0).toBeGreaterThanOrEqual(2);
        expect(s.top).toHaveLength(s.q1 - s.q0 + 1);
        expect(s.bot).toHaveLength(s.top.length);
      }
  });

  it("is the same for the same width", () => {
    expect(makePool(1280)).toEqual(pool);
  });

  it("runs dry on 20% to 45% of strokes", () => {
    let dry = 0,
      strokes = 0;
    for (const run of pool) {
      // a dry stroke is one main part and three streaks that share a start
      for (let i = 0; i < run.length; i++) {
        strokes++;
        const [a, b, c] = [run[i + 1], run[i + 2], run[i + 3]];
        if (a && b && c && a.q0 === b.q0 && b.q0 === c.q0) {
          dry++;
          i += 3;
        }
      }
    }
    expect(dry / strokes).toBeGreaterThan(0.2);
    expect(dry / strokes).toBeLessThan(0.45);
  });
});
