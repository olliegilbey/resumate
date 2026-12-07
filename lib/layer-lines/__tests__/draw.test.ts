/* eslint-disable functional/no-let -- the recording context mutates by design */
import { describe, expect, it } from "vitest";
import { makePool } from "../brush";
import { FOOT, drawPly, type DrawOptions } from "../draw";
import { buildLines, type Box } from "../field";

const W = 1280,
  H = 2400,
  title: Box = { left: 40, inkBottom: 180, over: 34, rest: 22 },
  lines = buildLines({ width: W, title, yEnd: H, still: false }),
  pool = makePool(W);

type Point = [x: number, y: number];
/** One filled path: its colour and every point given to it. */
interface Fill {
  style: string;
  pts: Point[];
}

/** Draw one canvas onto a 2D context that records each filled path. */
const drawn = (o: Partial<DrawOptions>): Fill[] => {
  const fills: Fill[] = [];
  let pts: Point[] = [];
  const g = {
    fillStyle: "",
    globalAlpha: 1,
    clearRect: () => undefined,
    closePath: () => undefined,
    beginPath: () => void (pts = []),
    moveTo: (x: number, y: number) => void pts.push([x, y]),
    lineTo: (x: number, y: number) => void pts.push([x, y]),
    fill: () => void fills.push({ style: g.fillStyle, pts }),
  };
  drawPly(g as unknown as CanvasRenderingContext2D, {
    lines,
    pool,
    width: W,
    top: 0,
    height: H,
    under: 0,
    t: 12.3,
    scrollTop: 200,
    viewport: 800,
    still: false,
    paper: "paper",
    ink: "ink",
    ...o,
  });
  return fills;
};

const lowest = (pts: Point[]) => Math.max(...pts.map((p) => p[1]));
/** A sheet's wave: every point but the two that close it along its foot. */
const wave = (f: Fill) => f.pts.slice(0, -2);
/** How far down a sheet runs: the y of the points that close it. */
const foot = (f: Fill) => f.pts.at(-1)![1];
const sheets = (fills: Fill[]) => fills.filter((f) => f.style == "paper");

describe("drawPly", () => {
  it("draws a sheet of paper, then the ink, for each line near the screen", () => {
    const fills = drawn({});
    expect(fills.length).toBeGreaterThan(20);
    expect(fills.map((f) => f.style)).toEqual(fills.map((_, i) => (i % 2 ? "ink" : "paper")));
  });

  it("stops each sheet below the ink drawn so far, not at the canvas's foot", () => {
    for (const t of [0, 1.7, 33.3, 600]) {
      let low = -Infinity;
      for (const s of sheets(drawn({ t }))) {
        low = Math.max(low, lowest(wave(s)) + FOOT);
        expect(foot(s)).toBeCloseTo(low, 3);
        // A band, where a sheet run to the foot would be most of the canvas.
        expect(foot(s)).toBeLessThan(H - 1000);
      }
    }
  });

  it("hides the ink of every line before under each later sheet", () => {
    for (const t of [0, 1.7, 33.3, 600]) {
      const fills = drawn({ t });
      let ink = -Infinity;
      fills.forEach((f) => {
        if (f.style == "ink") ink = Math.max(ink, lowest(f.pts));
        else expect(foot(f)).toBeGreaterThanOrEqual(ink);
      });
      expect(ink).toBeGreaterThan(0);
    }
  });

  it("runs every sheet down to the foot of what lies behind the canvas", () => {
    const top = 150,
      feet: number[] = [];
    let low = 700;
    for (const s of sheets(drawn({ top, under: top + 700 }))) {
      low = Math.max(low, lowest(wave(s)) + FOOT);
      expect(foot(s)).toBeCloseTo(low, 3);
      feet.push(foot(s));
    }
    // The first sheets stop at that foot, 700px down this canvas; later ones below their own ink.
    expect(feet[0]).toBe(700);
    expect(feet.at(-1)).toBeGreaterThan(700);
    // Behind a canvas there may be more than it is tall: its sheets stop at its foot, as before.
    for (const s of sheets(drawn({ top, height: 900, under: 5000 }))) expect(foot(s)).toBe(900);
  });

  it("with reduced motion draws the whole canvas, each sheet still a band", () => {
    const still = sheets(drawn({ still: true, scrollTop: 0, viewport: 100 }));
    expect(still.length).toBe(lines.length);
    for (const s of still) expect(foot(s) - Math.min(...s.pts.map((p) => p[1]))).toBeLessThan(400);
  });
});
