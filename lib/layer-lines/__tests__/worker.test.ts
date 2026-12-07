/* eslint-disable functional/no-let -- test doubles record and mutate by design */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DrawOptions } from "../draw";
import { assignPlies, buildLines } from "../field";
import type { DoneMsg, FromWorker, LayoutMsg, PlyBox, ReadReply, SpansMsg } from "../protocol";

// The worker keeps its canvases in module scope: each test loads a fresh module.
let paint: typeof import("../lines.worker").paint;

/** A 2D context that accepts every call and draws nothing. */
const fakeContext = () =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, key) => (key in target ? target[key] : () => undefined),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  });

/** OffscreenCanvas stand-in: a size and a context. */
class FakeOffscreen {
  width = 300;
  height = 150;
  ctx = fakeContext();
  getContext() {
    return this.ctx;
  }
}

/** The sky, three cards 300px tall and 60px apart, and the tail; canvas ids 10 to 14. */
const plies: PlyBox[] = [
  { left: 0, inkBottom: 198, over: 34, rest: 22, top: 0, bottom: 200, id: 10 },
  ...[0, 1, 2].map((i) => ({
    left: 100,
    inkBottom: 600 + i * 360,
    over: 10,
    top: 300 + i * 360,
    bottom: 600 + i * 360,
    id: 11 + i,
  })),
  { left: 0, inkBottom: 1444, over: 10, top: 1380, bottom: 1444, id: 14 },
];
const layout: LayoutMsg = {
  g: 3,
  W: 1280,
  still: false,
  dpr: 2,
  paper: "#fff",
  ink: "#00f",
  plies,
  keep: [10, 11, 12, 13, 14],
};

let sent: FromWorker[] = [];
const post = (m: FromWorker) => sent.push(m);
let canvases: FakeOffscreen[] = [];

describe("paint", () => {
  beforeEach(async () => {
    sent = [];
    vi.resetModules();
    ({ paint } = await import("../lines.worker"));
    canvases = plies.map(() => new FakeOffscreen());
    paint({ c: plies.map((p) => p.id), o: canvases as unknown as OffscreenCanvas[] }, post);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("answers a layout with one span per ply, for the same generation", () => {
    paint(layout, post);
    const { g, s } = sent[0] as SpansMsg;
    expect(g).toBe(3);
    expect(s).toHaveLength(plies.length);
    // The tail's lines stop at its own bottom.
    expect(s.at(-1)?.[1] ?? 1444).toBe(1444);
    for (const span of s) if (span) expect(span[0]).toBeLessThan(span[1]);
  });

  it("sizes each canvas to its window at device size, draws it, and says which it drew", () => {
    paint(layout, post);
    const f: DoneMsg["f"] = [
      [1, 100, 800],
      [2, 400, 600],
    ];
    paint({ g: 3, f, st: 300, vh: 800, t: 1.5 }, post);
    const done = sent[1] as DoneMsg;
    expect(done.g).toBe(3);
    expect(done.f).toEqual(f);
    expect(done.ms).toBeGreaterThanOrEqual(0);
    expect([canvases[1]!.width, canvases[1]!.height]).toEqual([2560, 1600]);
    expect([canvases[2]!.width, canvases[2]!.height]).toEqual([2560, 1200]);
  });

  it("tells each canvas how far down its paper must reach: the foot of all that lies behind it", async () => {
    const drawPly = vi.fn();
    vi.resetModules();
    vi.doMock("../draw", () => ({ drawPly }));
    ({ paint } = await import("../lines.worker"));
    vi.doUnmock("../draw");
    paint({ c: plies.map((p) => p.id), o: canvases as unknown as OffscreenCanvas[] }, post);
    paint(layout, post);
    paint({ g: 3, f: [1, 2, 3].map((k) => [k, 0, 1500]), st: 0, vh: 1500, t: 0 }, post);
    const under = drawPly.mock.calls.map((c) => (c[1] as DrawOptions).under);
    // Canvas 1 lies over the sky; canvas 2 over card 1 and the troughs of the lines behind it.
    const all = buildLines({ width: 1280, title: plies[0]!, yEnd: 1474, still: false }),
      by = assignPlies(all, plies.slice(1), 1280, false),
      trough = (k: number) =>
        Math.max(...all.filter((_, i) => by[i]! <= k).map((l) => l.y + l.amp * 1.6 + 8));
    // 4px past the foot of the ply before, so a card's border never shows under the paper.
    expect(under).toEqual([204, Math.max(604, trough(1)), Math.max(964, trough(2))]);
    expect(under[1]).toBeGreaterThan(604);
  });

  /** One window per ply that draws lines, each at the top of its span, at most 600px tall. */
  const fitting = (): DoneMsg["f"] =>
    (sent[0] as SpansMsg).s.flatMap((sp, k) =>
      sp ? [[k, sp[0], Math.min(600, sp[1] - sp[0])] as DoneMsg["f"][number]] : [],
    );

  it("draws a new layout at once into every window that still fits, and names them with the spans", () => {
    paint(layout, post);
    const f = fitting();
    expect(f.length).toBeGreaterThan(1);
    paint({ g: 3, f, st: 300, vh: 800, t: 1.5 }, post);
    const [k, , h] = f[0]!;
    const drawn = vi.fn();
    Object.assign(canvases[k]!.ctx, { setTransform: drawn });
    // The same page at a lower density: no card moved, so every window still fits.
    paint({ ...layout, g: 4, dpr: 1 }, post);
    const spans = sent[2] as SpansMsg;
    expect(spans.g).toBe(4);
    expect(spans.f).toEqual(f);
    expect(drawn).toHaveBeenCalledTimes(1);
    expect([canvases[k]!.width, canvases[k]!.height]).toEqual([1280, h]);
  });

  it("leaves a window its new span no longer holds, and one that was emptied, for the next request", () => {
    paint(layout, post);
    const f = fitting();
    paint({ g: 3, f, st: 300, vh: 800, t: 0 }, post);
    // The last window is emptied.
    const [k, y] = f.at(-1)!;
    paint({ g: 3, f: [[k, y, 0]], st: 300, vh: 800, t: 0 }, post);
    paint({ ...layout, g: 4 }, post);
    expect((sent.at(-1) as SpansMsg).f).toEqual(f.slice(0, -1));
    // Every card 2000px further down the page: each window is above its ply's new span.
    const moved = plies.map((b) => ({
      ...b,
      top: b.top + 2000,
      bottom: b.bottom + 2000,
      inkBottom: b.inkBottom + 2000,
    }));
    paint({ ...layout, g: 5, plies: moved }, post);
    expect((sent.at(-1) as SpansMsg).f).toEqual([]);
  });

  it("keeps the bottom of a window whose ply the main thread hung from its bottom", () => {
    paint(layout, post);
    const f = fitting();
    paint({ g: 3, f, st: 300, vh: 800, t: 0 }, post);
    // The last card and the tail move up 100px, and are marked: their lines start higher.
    const up = plies.map((b, i) =>
      i > 2
        ? { ...b, top: b.top - 100, bottom: b.bottom - 100, inkBottom: b.inkBottom - 100, up: true }
        : b,
    );
    paint({ ...layout, g: 4, plies: up }, post);
    const { s, f: drawn } = sent.at(-1) as SpansMsg;
    const was = new Map(f.map(([k, y, h]) => [k, y + h]));
    for (const [k, y, h] of drawn) {
      if (k > 2) {
        // The bottom stays; the top is the new span's.
        expect(y + h).toBe(was.get(k));
        expect(y).toBe(s[k]![0]);
      } else expect(y).toBe(f.find((j) => j[0] == k)![1]);
    }
    expect(drawn.some((j) => j[0] > 2)).toBe(true);
  });

  it("draws nothing at once for a page of a new width", () => {
    paint(layout, post);
    paint({ g: 3, f: fitting(), st: 300, vh: 800, t: 0 }, post);
    paint({ ...layout, g: 4, W: 1265 }, post);
    expect((sent.at(-1) as SpansMsg).f).toEqual([]);
  });

  it("empties a canvas asked for height 0", () => {
    paint(layout, post);
    paint({ g: 3, f: [[1, 100, 800]], st: 0, vh: 800, t: 0 }, post);
    paint({ g: 3, f: [[1, 100, 0]], st: 5000, vh: 800, t: 0 }, post);
    expect([canvases[1]!.width, canvases[1]!.height]).toEqual([0, 0]);
  });

  it("empties a canvas no ply draws, and lets go of one no longer on the page", () => {
    paint(layout, post);
    paint({ g: 3, f: [[2, 400, 600]], st: 0, vh: 800, t: 0 }, post);
    // Ply 2's canvas (id 12) turns sticky; id 13 leaves the page.
    paint(
      {
        ...layout,
        g: 4,
        plies: plies.filter((p) => p.id != 12 && p.id != 13),
        keep: [10, 11, 12, 14],
      },
      post,
    );
    expect([canvases[2]!.width, canvases[2]!.height]).toEqual([0, 0]);
    expect([canvases[3]!.width, canvases[3]!.height]).toEqual([0, 0]);
  });

  it("empties every canvas on a release, so the probe's area falls to 0, and keeps them", () => {
    vi.stubEnv("NEXT_PUBLIC_E2E", "1");
    paint(layout, post);
    paint(
      {
        g: 3,
        f: [
          [1, 100, 800],
          [2, 400, 600],
        ],
        st: 0,
        vh: 800,
        t: 0,
      },
      post,
    );
    paint({ q: 1, r: null }, post);
    expect((sent.at(-1) as ReadReply).a).toBe(2560 * 1600 + 2560 * 1200 + 3 * 300 * 150);
    paint({ keep: null }, post);
    paint({ q: 2, r: null }, post);
    expect((sent.at(-1) as ReadReply).a).toBe(0);
    // Kept: the next run, on the same canvases, draws again.
    paint({ ...layout, g: 4 }, post);
    paint({ g: 4, f: [[1, 100, 800]], st: 0, vh: 800, t: 0 }, post);
    expect([canvases[1]!.width, canvases[1]!.height]).toEqual([2560, 1600]);
  });

  it("lets go of canvases not in a keep list sent without a layout", () => {
    vi.stubEnv("NEXT_PUBLIC_E2E", "1");
    paint({ keep: [10] }, post);
    paint({ q: 1, r: null }, post);
    expect((sent.at(-1) as ReadReply).a).toBe(0);
    expect(canvases.every((c) => c.width == 0 && c.height == 0)).toBe(true);
  });

  it("skips a window whose canvas it never got", () => {
    paint({ ...layout, plies: [...plies.slice(0, 4), { ...plies[4]!, id: 99 }] }, post);
    paint({ g: 3, f: [[4, 1300, 200]], st: 0, vh: 800, t: 0 }, post);
    expect(sent.at(-1)).toMatchObject({ g: 3, f: [[4, 1300, 200]] });
  });

  it("answers fail when it cannot draw", () => {
    vi.spyOn(FakeOffscreen.prototype, "getContext").mockReturnValue(null as never);
    paint(layout, post);
    paint({ g: 3, f: [[1, 0, 800]], st: 0, vh: 800, t: 0 }, post);
    expect(sent[1]).toEqual({ fail: 1 });
  });
});
