/* eslint-disable functional/no-let, functional/immutable-data -- test doubles record and mutate by design */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CanvasMsg,
  DoneMsg,
  DrawMsg,
  FromWorker,
  Job,
  LayoutMsg,
  SpansMsg,
} from "../protocol";

// The runtime keeps one worker per tab in module scope: each test loads a fresh module.
let startLines: typeof import("../runtime").startLines;

/** ResizeObserver stand-in: records every instance so a test can fire its callback. */
class FakeResizeObserver {
  static all: FakeResizeObserver[] = [];
  observed: Element[] = [];
  unobserved: Element[] = [];
  disconnect = vi.fn();
  constructor(public callback: ResizeObserverCallback) {
    FakeResizeObserver.all.push(this);
  }
  observe(el: Element) {
    this.observed.push(el);
  }
  unobserve(el: Element) {
    this.unobserved.push(el);
  }
  /** Report a size change, as the browser would after layout. */
  fire() {
    this.callback([], this as unknown as ResizeObserver);
  }
}

/** Worker stand-in: records what the runtime posts; `reply` answers as the worker would. */
class FakeWorker {
  static all: FakeWorker[] = [];
  sent: unknown[] = [];
  onmessage: ((e: MessageEvent<FromWorker>) => void) | null = null;
  onerror: (() => void) | null = null;
  terminate = vi.fn();
  constructor(public url: URL) {
    FakeWorker.all.push(this);
  }
  postMessage(m: unknown) {
    this.sent.push(m);
  }
  reply(data: FromWorker) {
    this.onmessage?.({ data } as MessageEvent<FromWorker>);
  }
  get layouts() {
    return this.sent.filter((m): m is LayoutMsg => "plies" in (m as object));
  }
  get draws() {
    return this.sent.filter((m): m is DrawMsg => "f" in (m as object));
  }
  get handed() {
    return this.sent.filter((m): m is CanvasMsg => "o" in (m as object));
  }
  /** Answer the latest draw request as done. */
  done(ms = 1) {
    const d = this.draws.at(-1)!;
    this.reply({ g: d.g, f: d.f, ms } satisfies DoneMsg);
    return d;
  }
}

/** Give an element fixed layout numbers, since jsdom does no layout. */
const layout = (el: HTMLElement, n: { top?: number; left?: number; height?: number }) => {
  Object.defineProperty(el, "offsetTop", { configurable: true, get: () => n.top ?? 0 });
  Object.defineProperty(el, "offsetLeft", { configurable: true, get: () => n.left ?? 0 });
  Object.defineProperty(el, "offsetHeight", { configurable: true, get: () => n.height ?? 0 });
};

/**
 * Build one ply as `components/ui/Card.tsx` renders it: a canvas, then a card
 * of class `cls` with `data` set, at page y `top`, `height` px tall.
 */
function ply(cls: string, top: number, height: number, data: Record<string, string>) {
  const p = document.createElement("div");
  p.className = "ply";
  const canvas = document.createElement("canvas");
  canvas.className = "ply-lines";
  const card = document.createElement("section");
  card.className = cls;
  Object.assign(card.dataset, data);
  // jsdom computes no defaults; a browser reports "0px"
  card.style.paddingBottom = "0px";
  card.style.borderBottomWidth = "0px";
  p.append(canvas, card);
  layout(p, { top, height });
  layout(card, { left: 100, height });
  return p;
}

/**
 * Build a page as `components/ui/Page.tsx` renders it: the sky, `cards` cards
 * 300px tall and 60px apart, and the tail. Returns the root.
 */
function page(cards: number, opts: { sticky?: number } = {}): HTMLElement {
  const root = document.createElement("main");
  root.className = "lines-root";
  Object.defineProperty(root, "clientWidth", { configurable: true, get: () => 1280 });
  root.append(ply("card card--bare card--sky", 0, 200, { ink: "-2", over: "34", rest: "22" }));
  for (let i = 0; i < cards; i++) {
    const p = ply("card", 300 + i * 360, 300, { ink: "0", over: "10" });
    if (opts.sticky === i) p.style.position = "sticky";
    root.append(p);
  }
  root.append(ply("card card--bare card--tail", 300 + cards * 360, 64, {}));
  document.body.append(root);
  return root;
}

let frames: FrameRequestCallback[] = [];
/** Run the pending animation frame at `ms`. */
const tick = (ms: number) => frames.splice(0).forEach((cb) => cb(ms));
const worker = () => FakeWorker.all[0] as FakeWorker;
const observer = () => FakeResizeObserver.all[0] as FakeResizeObserver;
/** Let the MutationObserver deliver what changed in the page. */
const mutations = () => new Promise<void>((done) => setTimeout(done, 0));
/**
 * Answer the latest layout with one span per ply, each covering the whole first screens, and `f`,
 * the windows the worker drew at once with it.
 */
const spans = (w: FakeWorker, f: Job[] = []) => {
  const l = w.layouts.at(-1)!;
  w.reply({ g: l.g, s: l.plies.map((p) => [p.top - 50, p.bottom + 50]), f } satisfies SpansMsg);
};

/**
 * Make the page's tail 1px taller and report it, as the browser would: a real change, so a new
 * layout. A report with nothing moved sends none.
 */
const grow = (root: HTMLElement) => {
  const tail = root.lastElementChild as HTMLElement,
    height = tail.offsetHeight + 1;
  Object.defineProperty(tail, "offsetHeight", { configurable: true, get: () => height });
  observer().fire();
};

describe("startLines", () => {
  beforeEach(async () => {
    FakeResizeObserver.all = [];
    FakeWorker.all = [];
    frames = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("OffscreenCanvas", class {});
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((cb: FrameRequestCallback) => frames.push(cb)),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.stubGlobal("innerHeight", 800);
    // jsdom has no transferControlToOffscreen: hand back a token per canvas.
    HTMLCanvasElement.prototype.transferControlToOffscreen = vi.fn(function () {
      return { offscreen: true } as unknown as OffscreenCanvas;
    });
    vi.resetModules();
    ({ startLines } = await import("../runtime"));
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen;
  });

  it("draws nothing, silently, without OffscreenCanvas", () => {
    vi.stubGlobal("OffscreenCanvas", undefined);
    const root = page(3);
    const stop = startLines(root);
    expect(FakeWorker.all).toHaveLength(0);
    expect(() => stop()).not.toThrow();
    expect(root.classList.contains("lines-on")).toBe(false);
  });

  it("draws nothing, silently, without transferControlToOffscreen", () => {
    delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen;
    const root = page(3);
    startLines(root);
    expect(FakeWorker.all).toHaveLength(0);
    expect(root.classList.contains("lines-on")).toBe(false);
  });

  it("loads the worker from its own module", () => {
    startLines(page(1));
    expect(String(worker().url)).toMatch(/lines\.worker\.ts/);
  });

  it("hands each canvas to the worker once, before the layout", () => {
    const root = page(3);
    startLines(root);
    expect(worker().handed).toHaveLength(1);
    expect(worker().handed[0]!.c).toEqual([0, 1, 2, 3, 4]);
    expect(worker().sent.indexOf(worker().handed[0])).toBeLessThan(
      worker().sent.indexOf(worker().layouts[0]),
    );
    (FakeResizeObserver.all[0] as FakeResizeObserver).fire();
    expect(worker().handed).toHaveLength(1);
    expect(HTMLCanvasElement.prototype.transferControlToOffscreen).toHaveBeenCalledTimes(5);
  });

  it("keeps one worker, and the canvases it holds, for the next run", () => {
    const root = page(3);
    startLines(root)();
    startLines(root);
    expect(FakeWorker.all).toHaveLength(1);
    expect(worker().handed).toHaveLength(1);
    expect(worker().layouts.map((l) => l.g)).toEqual([1, 2]);
  });

  it("sends the worker every ply's box, leaving a sticky ply out", () => {
    const root = page(4, { sticky: 1 });
    startLines(root);
    const { plies, W, g, keep } = worker().layouts[0]!;
    expect(W).toBe(1280);
    expect(g).toBe(1);
    // the sky, 4 cards less the sticky one, and the tail
    expect(plies).toHaveLength(5);
    // card i has its ink bottom at 300 + i * 360 + 300; card 1 (ink bottom 960) is missing
    expect(plies.slice(1).map((p) => p.inkBottom)).toEqual([600, 1320, 1680, 1804]);
    expect(plies[0]).toMatchObject({ top: 0, bottom: 200, over: 34, rest: 22, id: 0 });
    // the sticky ply's canvas is kept, but no ply draws it
    expect(keep).toEqual([0, 1, 2, 3, 4, 5]);
    expect(plies.map((p) => p.id)).toEqual([0, 1, 3, 4, 5]);
  });

  it("measures each card's box: offsets, ink and over", () => {
    const root = page(2);
    const card = root.querySelectorAll<HTMLElement>(".card")[1] as HTMLElement;
    card.dataset.ink = "3";
    card.dataset.over = "4";
    card.style.paddingBottom = "18px";
    card.style.borderBottomWidth = "1px";
    card.style.borderBottomStyle = "solid";
    startLines(root);
    expect(worker().layouts[0]!.plies[1]).toMatchObject({
      left: 100,
      inkBottom: 300 + 300 - 18 - 1 - 3,
      over: 4,
    });
  });

  it("asks for no frame until the worker has sent the spans", () => {
    startLines(page(3));
    tick(100);
    expect(worker().draws).toHaveLength(0);
    spans(worker());
    tick(200);
    expect(worker().draws).toHaveLength(1);
  });

  it("keeps each canvas where it is on the page when a card above grows, until the new layout is drawn", () => {
    const root = page(3);
    startLines(root);
    spans(worker());
    tick(100);
    worker().done();
    const plies = [...root.querySelectorAll<HTMLElement>(".ply")];
    const pageTop = (i: number) =>
      plies[i]!.offsetTop + parseFloat(plies[i]!.querySelector("canvas")!.style.top);
    const before = [1, 2, 3, 4].map(pageTop);
    // The first card grows by 100px (a toggle shows a taller field): every ply below it moves down.
    for (const [i, top] of [
      [2, 760],
      [3, 1120],
      [4, 1480],
    ] as const)
      Object.defineProperty(plies[i], "offsetTop", { configurable: true, get: () => top });
    observer().fire();
    // Measured again, the worker not yet answered: the lines stay put on the page.
    expect([1, 2, 3, 4].map(pageTop)).toEqual(before);
  });

  it("leaves each canvas where it is when the page width changes", () => {
    const root = page(3);
    startLines(root);
    spans(worker());
    tick(100);
    worker().done();
    const cv = root.querySelectorAll("canvas")[1] as HTMLCanvasElement;
    const style = cv.style.cssText;
    Object.defineProperty(root, "clientWidth", { configurable: true, get: () => 1265 });
    observer().fire();
    expect(cv.style.cssText).toBe(style);
  });

  /** Start a page of three cards, draw its first frame, and move every ply from the third by `by` px. */
  const moved = (by: number) => {
    const root = page(3);
    startLines(root);
    spans(worker());
    tick(100);
    const first = worker().done();
    const plies = [...root.querySelectorAll<HTMLElement>(".ply")];
    for (const i of [2, 3, 4]) {
      const top = plies[i]!.offsetTop + by;
      Object.defineProperty(plies[i], "offsetTop", { configurable: true, get: () => top });
    }
    observer().fire();
    return { plies, first, canvas: (i: number) => plies[i]!.querySelector("canvas")! };
  };

  it("hangs the canvas of a ply that moved up from its bottom, and tells the worker", () => {
    // The first card shrinks by 100px: the plies below it move up.
    const { canvas, first } = moved(-100);
    const [, y, h] = first.f.find((j) => j[0] == 2)!;
    // Ply 2 is now at 560, 300px tall: its bottom is at 860, the window's at y + h.
    expect(canvas(2).style.top).toBe("auto");
    expect(canvas(2).style.bottom).toBe(`${860 - y - h}px`);
    // The card that shrank did not move: its canvas keeps its top.
    expect(canvas(1).style.bottom).toBe("");
    expect(
      worker()
        .layouts.at(-1)!
        .plies.map((p) => !!p.up),
    ).toEqual([false, false, true, true, true]);
  });

  it("keeps a canvas's edge through a second measure the worker has not answered", () => {
    const { canvas } = moved(-100);
    const bottom = canvas(2).style.bottom;
    // Measured again with nothing moved (two observers report one change): the worker may
    // already have drawn the taller window, so only the bottom is still known.
    observer().fire();
    expect(canvas(2).style.bottom).toBe(bottom);
    expect(worker().layouts.at(-1)!.plies[2]!.up).toBe(true);
  });

  it("sets each canvas at the window the worker drew at once with a new layout, from its top again", () => {
    const { canvas, first } = moved(-100);
    const [, y, h] = first.f.find((j) => j[0] == 2)!;
    // The worker kept the bottom and drew 80px further up.
    spans(worker(), [[2, y - 80, h + 80]]);
    expect(canvas(2).style.bottom).toBe("");
    expect(canvas(2).style.top).toBe(`${y - 80 - 560}px`);
    // The next measure is free to choose the edge again.
    observer().fire();
    expect(worker().layouts.at(-1)!.plies[2]!.up).toBe(false);
  });

  it("with reduced motion, draws each canvas twice more after a new layout, then no more", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    const root = page(3);
    startLines(root);
    spans(worker());
    tick(100);
    const placed = worker()
      .done()
      .f.filter((j) => j[2]);
    tick(150);
    const asked = worker().draws.length;
    grow(root);
    // The worker drew every window with the layout. The cuts stay through one frame asked for
    // after it (the screen may not show that drawing yet) and go with the second.
    spans(worker(), placed);
    tick(200);
    expect(worker().draws).toHaveLength(asked + 1);
    expect(worker().draws.at(-1)!.f).toEqual(placed);
    worker().done();
    tick(300);
    expect(worker().draws).toHaveLength(asked + 2);
    worker().done();
    tick(400);
    expect(worker().draws).toHaveLength(asked + 2);
  });

  it("with reduced motion, asks again for a window the worker did not draw with the layout", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    startLines(page(3));
    spans(worker());
    tick(100);
    const placed = worker()
      .done()
      .f.filter((j) => j[2]);
    observer().fire();
    spans(worker(), []);
    tick(200);
    expect(worker().draws.at(-1)!.f).toEqual(placed);
  });

  it("moves a canvas only once the worker has drawn its new window, then fades the lines in", () => {
    const root = page(3);
    startLines(root);
    spans(worker());
    tick(100);
    const [k, y, h] = worker().draws[0]!.f[0]!;
    const cv = root.querySelectorAll("canvas")[k] as HTMLCanvasElement;
    // Asked, not yet drawn: the canvas has not moved.
    expect(cv.style.top).toBe("");
    expect(root.classList.contains("lines-on")).toBe(false);
    worker().done();
    expect(cv.style.top).toBe(`${y - [0, 300, 660, 1020, 1380][k]!}px`);
    // The height follows the bitmap the worker drew, h device-independent px tall.
    expect(h).toBeGreaterThan(0);
    expect(cv.style.height).toBe("auto");
    expect(root.classList.contains("lines-on")).toBe(true);
  });

  it("keeps one frame in flight", () => {
    startLines(page(3));
    spans(worker());
    tick(100);
    tick(200);
    tick(300);
    expect(worker().draws).toHaveLength(1);
    worker().done();
    tick(400);
    expect(worker().draws).toHaveLength(2);
  });

  it("does not move canvases for a frame drawn for an older layout", () => {
    const root = page(3);
    startLines(root);
    spans(worker());
    tick(100);
    grow(root);
    worker().done();
    expect([...root.querySelectorAll("canvas")].map((c) => c.style.top)).toEqual(Array(5).fill(""));
    expect(root.classList.contains("lines-on")).toBe(false);
  });

  it("observes the root and every card", () => {
    const root = page(3);
    startLines(root);
    const ro = FakeResizeObserver.all[0] as FakeResizeObserver;
    expect(ro.observed[0]).toBe(root);
    expect(ro.observed.slice(1)).toEqual([...root.querySelectorAll(".card")]);
  });

  it("sends no layout and touches no canvas when a change in the page moves nothing", async () => {
    const root = page(3);
    startLines(root);
    spans(worker());
    tick(100);
    worker().done();
    const styles = () => [...root.querySelectorAll("canvas")].map((cv) => cv.style.cssText);
    const before = styles();
    // The download modal opens, then changes step: it sits above the page, so no ply moves.
    const dialog = root.appendChild(document.createElement("dialog"));
    await mutations();
    dialog.append(document.createElement("p"));
    await mutations();
    observer().fire();
    expect(worker().layouts).toHaveLength(1);
    expect(styles()).toEqual(before);
    // The lines keep moving: the layout in use is still the one the worker drew.
    tick(200);
    expect(worker().draws).toHaveLength(2);
  });

  it("measures a card mounted after start, observes it, and hands its canvas over", async () => {
    const root = page(2);
    startLines(root);
    // A search mounts a card above the tail, and nothing changes size (the explorer at 1280px).
    const added = ply("card", 1020, 300, { ink: "0", over: "5" });
    root.insertBefore(added, root.lastElementChild);
    await mutations();
    expect(worker().layouts).toHaveLength(2);
    expect(worker().layouts[1]!.plies.map((p) => p.id)).toEqual([0, 1, 2, 4, 3]);
    expect(worker().layouts[1]!.plies[3]).toMatchObject({ over: 5, inkBottom: 1020 + 300 });
    expect(worker().handed.map((h) => h.c)).toEqual([[0, 1, 2, 3], [4]]);
    expect(observer().observed).toContain(added.querySelector(".card"));
    // Observing again would report again: each card is observed once.
    expect(new Set(observer().observed).size).toBe(observer().observed.length);
  });

  it("lets go of a removed card's canvas, and hands no canvas over twice", async () => {
    const root = page(3);
    startLines(root);
    const plies = root.querySelectorAll(".ply");
    // Card 1 (canvas 2) leaves; card 2 (canvas 3) moves to the top, as a keyed list reorders.
    const gone = plies[2] as HTMLElement;
    gone.remove();
    root.insertBefore(plies[3] as HTMLElement, plies[1] as HTMLElement);
    await mutations();
    expect(worker().layouts.at(-1)!.keep).toEqual([0, 3, 1, 4]);
    expect(observer().unobserved).toEqual([gone.querySelector(".card")]);
    expect(worker().handed).toHaveLength(1);
    expect(HTMLCanvasElement.prototype.transferControlToOffscreen).toHaveBeenCalledTimes(5);
  });

  it("reads the device pixel ratio at every measure, at most 2", () => {
    vi.stubGlobal("devicePixelRatio", 1);
    startLines(page(2));
    // The page is zoomed, or the window moves to a sharper screen.
    vi.stubGlobal("devicePixelRatio", 3);
    observer().fire();
    expect(worker().layouts.map((l) => l.dpr)).toEqual([1, 2]);
  });

  describe("pixel density under load", () => {
    /**
     * On a 60Hz screen, ask for a frame `gap` ms after the last one asked for, and answer it.
     * The animation frame 16ms after the last is too soon to ask at: it shows the screen's rate.
     */
    let at = 0;
    const frame = (gap: number) => {
      if (at) tick(at + 16);
      tick((at += gap));
      worker().done();
    };
    beforeEach(() => {
      at = 0;
    });

    it("steps down from 2 to 1.5 to 1 after six slow frames in a row, then no further", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      startLines(page(3));
      spans(worker());
      // The first frame has none before it: never slow.
      frame(80);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2]);
      for (let i = 0; i < 6; i++) frame(80);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2, 1.5]);
      spans(worker());
      for (let i = 0; i < 6; i++) frame(80);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2, 1.5, 1]);
      spans(worker());
      for (let i = 0; i < 12; i++) frame(80);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2, 1.5, 1]);
    });

    it("counts a frame slow when asked for more than 45ms after the last, the worker busy or not", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      startLines(page(3));
      spans(worker());
      // 40ms is every frame of a 50Hz or 75Hz screen: not slow.
      for (let i = 0; i < 12; i++) frame(45);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2]);
      // The worker answers each frame at once here: the browser ran its animation frames late.
      for (let i = 0; i < 6; i++) frame(46);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2, 1.5]);
    });

    it("counts a frame slow when the worker held the one before for too long", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      startLines(page(3));
      spans(worker());
      tick((at += 33));
      for (let i = 0; i < 6; i++) {
        // An animation frame comes every 17ms. The worker answers after two: the next is asked 51ms on.
        tick((at += 17));
        tick((at += 17));
        worker().done();
        tick((at += 17));
      }
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2, 1.5]);
    });

    it("takes a gap of a second or more for a pause, not a slow frame", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      startLines(page(3));
      spans(worker());
      for (let i = 0; i < 12; i++) frame(1000);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2]);
    });

    it("does not take a 40Hz screen for a slow one: its limit is two of its own frames", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      startLines(page(3));
      spans(worker());
      // An animation frame every 25ms: a frame is asked for at every second one, 50ms apart.
      for (let i = 0; i < 14; i++) {
        tick((at += 25));
        worker().done();
        tick((at += 25));
      }
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2]);
      // Now it misses one animation frame in three: 75ms apart.
      for (let i = 0; i < 6; i++) {
        tick((at += 50));
        worker().done();
        tick((at += 25));
      }
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2, 1.5]);
    });

    it("lowers the density in place of the frame, so no answer comes for a layout gone", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      startLines(page(3));
      spans(worker());
      for (let i = 0; i < 6; i++) frame(80);
      const asked = worker().draws.length;
      tick(at + 16);
      tick((at += 80));
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2, 1.5]);
      expect(worker().draws).toHaveLength(asked);
      // The new layout's spans start the frames again.
      spans(worker());
      tick((at += 33));
      expect(worker().draws).toHaveLength(asked + 1);
      expect(worker().draws.at(-1)!.g).toBe(worker().layouts.at(-1)!.g);
    });

    it("keeps full density while frames keep up, and a fast frame resets the count", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      startLines(page(3));
      spans(worker());
      for (let i = 0; i < 20; i++) frame(33);
      for (let i = 0; i < 5; i++) frame(80);
      frame(33);
      for (let i = 0; i < 5; i++) frame(80);
      expect(worker().layouts.map((l) => l.dpr)).toEqual([2]);
    });

    it("never measures again on a 1x screen, however slow the frames", () => {
      vi.stubGlobal("devicePixelRatio", 1);
      startLines(page(3));
      spans(worker());
      for (let i = 0; i < 12; i++) frame(200);
      expect(worker().layouts).toHaveLength(1);
    });

    it("keeps the lower density for the next run in the tab", () => {
      vi.stubGlobal("devicePixelRatio", 2);
      const root = page(3);
      const stop = startLines(root);
      spans(worker());
      for (let i = 0; i < 7; i++) frame(80);
      stop();
      startLines(root);
      expect(worker().layouts.at(-1)!.dpr).toBe(1.5);
    });
  });

  it("stop disconnects the observers, cancels the frame and stops listening", () => {
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    const stop = startLines(page(3));
    spans(worker());
    stop();
    expect(cancelAnimationFrame).toHaveBeenCalled();
    expect(FakeResizeObserver.all[0]?.disconnect).toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
    expect(worker().onmessage).toBeNull();
    expect(worker().onerror).toBeNull();
  });

  it("stop has the worker empty every canvas, keeping them for the next run", () => {
    const stop = startLines(page(3));
    stop();
    expect(worker().sent.at(-1)).toEqual({ keep: null });
  });

  it("tells the worker which canvases remain when there are too few plies to draw", () => {
    const root = page(3);
    startLines(root);
    // The page changes to one with only the sky.
    [...root.querySelectorAll(".ply")].slice(1).forEach((p) => p.remove());
    (FakeResizeObserver.all[0] as FakeResizeObserver).fire();
    expect(worker().layouts).toHaveLength(1);
    expect(worker().sent.at(-1)).toEqual({ keep: [0] });
  });

  it("draws nothing, silently, when the worker cannot be made", () => {
    vi.stubGlobal(
      "Worker",
      class {
        constructor() {
          throw new Error("blocked");
        }
      },
    );
    const root = page(3);
    let stop: () => void = () => {};
    expect(() => {
      stop = startLines(root);
    }).not.toThrow();
    expect(() => stop()).not.toThrow();
    expect(root.classList.contains("lines-on")).toBe(false);
  });

  it("with reduced motion, asks for one frame and then no more", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    startLines(page(3));
    spans(worker());
    tick(100);
    expect(worker().draws).toHaveLength(1);
    worker().done();
    // The still loop asks once more after a frame, in case a scroll needs a move; nothing does.
    tick(200);
    tick(300);
    expect(worker().draws).toHaveLength(1);
    expect(frames).toHaveLength(0);
  });

  it("measures nothing after stop", async () => {
    const root = page(3);
    const stop = startLines(root);
    stop();
    observer().fire();
    root.insertBefore(ply("card", 1380, 300, {}), root.lastElementChild);
    await mutations();
    expect(worker().layouts).toHaveLength(1);
  });

  it("takes the lines away, for good, when the worker cannot draw", () => {
    const root = page(3);
    startLines(root);
    root.classList.add("lines-on");
    worker().reply({ fail: 1 });
    expect(root.classList.contains("lines-on")).toBe(false);
    expect(FakeResizeObserver.all[0]?.disconnect).toHaveBeenCalled();
    startLines(root);
    expect(worker().layouts).toHaveLength(1);
  });

  it("takes the lines away when the worker throws", () => {
    const root = page(3);
    startLines(root);
    root.classList.add("lines-on");
    worker().onerror?.();
    expect(root.classList.contains("lines-on")).toBe(false);
    expect(FakeResizeObserver.all[0]?.disconnect).toHaveBeenCalled();
  });

  it("stops and takes the lines away when a frame throws", () => {
    const root = page(3);
    startLines(root);
    spans(worker());
    root.classList.add("lines-on");
    root.getBoundingClientRect = () => {
      throw new Error("boom");
    };
    expect(() => tick(100)).not.toThrow();
    expect(root.classList.contains("lines-on")).toBe(false);
    expect(FakeResizeObserver.all[0]?.disconnect).toHaveBeenCalled();
  });
});
