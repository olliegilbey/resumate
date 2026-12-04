/* eslint-disable functional/no-let, functional/immutable-data -- test doubles record and mutate by design */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Box } from "../field";

// Spy on the field's ply assignment, keeping the real maths.
const assignSpy = vi.hoisted(() => vi.fn());
vi.mock("../field", async (importOriginal) => {
  const real = await importOriginal<typeof import("../field")>();
  return {
    ...real,
    assignPlies: (...args: Parameters<typeof real.assignPlies>) => {
      assignSpy(...args);
      return real.assignPlies(...args);
    },
  };
});

import { startLines } from "../runtime";

/** ResizeObserver stand-in: records every instance so a test can fire its callback. */
class FakeResizeObserver {
  static all: FakeResizeObserver[] = [];
  observed: Element[] = [];
  disconnect = vi.fn();
  constructor(public callback: ResizeObserverCallback) {
    FakeResizeObserver.all.push(this);
  }
  observe(el: Element) {
    this.observed.push(el);
  }
  unobserve() {}
  /** Report a size change, as the browser would after layout. */
  fire() {
    this.callback([], this as unknown as ResizeObserver);
  }
}

/** A 2D context that accepts every call and draws nothing. */
const fakeContext = () =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, key) => (key in target ? target[key] : () => undefined),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

/** Give an element fixed layout numbers, since jsdom does no layout. */
const layout = (el: HTMLElement, n: { top?: number; left?: number; height?: number }) => {
  Object.defineProperty(el, "offsetTop", { configurable: true, get: () => n.top ?? 0 });
  Object.defineProperty(el, "offsetLeft", { configurable: true, get: () => n.left ?? 0 });
  Object.defineProperty(el, "offsetHeight", { configurable: true, get: () => n.height ?? 0 });
};

/**
 * Build a page as `components/ui/Page.tsx` renders it: the sky, `cards` cards
 * 300px tall and 60px apart, and the tail. Returns the root.
 */
function page(cards: number, opts: { sticky?: number } = {}): HTMLElement {
  const root = document.createElement("main");
  root.className = "lines-root";
  Object.defineProperty(root, "clientWidth", { configurable: true, get: () => 1280 });
  const ply = (cls: string, top: number, height: number, data: Record<string, string>) => {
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
    root.append(p);
    return p;
  };
  ply("card card--bare card--sky", 0, 200, { ink: "-2", over: "34", rest: "22" });
  for (let i = 0; i < cards; i++) {
    const p = ply("card", 300 + i * 360, 300, { ink: "0", over: "10" });
    if (opts.sticky === i) p.style.position = "sticky";
  }
  ply("card card--bare card--tail", 300 + cards * 360, 64, {});
  document.body.append(root);
  return root;
}

describe("startLines", () => {
  beforeEach(() => {
    FakeResizeObserver.all = [];
    assignSpy.mockClear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn(() => 7),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => fakeContext() as never,
    );
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns a callable stop and throws nothing when canvases have no 2D context", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
    const root = page(3);
    let stop: () => void = () => {};
    expect(() => {
      stop = startLines(root);
    }).not.toThrow();
    expect(typeof stop).toBe("function");
    expect(() => stop()).not.toThrow();
    expect(root.classList.contains("lines-on")).toBe(false);
  });

  it("adds lines-on once the page is measured", () => {
    const root = page(3);
    startLines(root);
    expect(root.classList.contains("lines-on")).toBe(true);
  });

  it("stop disconnects the observers and cancels the pending frame", () => {
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    const root = page(3);
    const stop = startLines(root);
    expect(requestAnimationFrame).toHaveBeenCalled();
    stop();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(7);
    expect(FakeResizeObserver.all[0]?.disconnect).toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
  });

  it("observes the root and every card", () => {
    const root = page(3);
    startLines(root);
    const ro = FakeResizeObserver.all[0] as FakeResizeObserver;
    expect(ro.observed[0]).toBe(root);
    expect(ro.observed.slice(1)).toEqual([...root.querySelectorAll(".card")]);
  });

  it("measures again when the ResizeObserver reports", () => {
    const root = page(3);
    const width = vi.fn(() => 1280);
    Object.defineProperty(root, "clientWidth", { configurable: true, get: width });
    startLines(root);
    expect(width).toHaveBeenCalledTimes(1);
    (FakeResizeObserver.all[0] as FakeResizeObserver).fire();
    expect(width).toHaveBeenCalledTimes(2);
    expect(assignSpy).toHaveBeenCalledTimes(2);
  });

  it("measures nothing after stop", () => {
    const root = page(3);
    const stop = startLines(root);
    stop();
    (FakeResizeObserver.all[0] as FakeResizeObserver).fire();
    expect(assignSpy).toHaveBeenCalledTimes(1);
  });

  it("leaves a sticky ply out of the cards passed to assignPlies", () => {
    const root = page(4, { sticky: 1 });
    startLines(root);
    const cards = assignSpy.mock.calls[0]?.[1] as Box[];
    // 4 cards + the tail, less the sticky one
    expect(cards).toHaveLength(4);
    // card i has its ink bottom at 300 + i * 360 + 300; card 1 (ink bottom 960) is missing
    expect(cards.map((c) => c.inkBottom)).toEqual([600, 1320, 1680, 1804]);
  });

  it("passes each card's box: offsets, ink and over", () => {
    const root = page(2);
    const card = root.querySelectorAll<HTMLElement>(".card")[1] as HTMLElement;
    card.dataset.ink = "3";
    card.dataset.over = "4";
    card.style.paddingBottom = "18px";
    card.style.borderBottomWidth = "1px";
    card.style.borderBottomStyle = "solid";
    startLines(root);
    const [first] = assignSpy.mock.calls[0]?.[1] as Box[];
    expect(first).toMatchObject({ left: 100, inkBottom: 300 + 300 - 18 - 1 - 3, over: 4 });
  });

  it("stops and takes the lines away when a frame throws", () => {
    let tick: FrameRequestCallback = () => {};
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((cb: FrameRequestCallback) => {
        tick = cb;
        return 7;
      }),
    );
    const root = page(3);
    startLines(root);
    expect(root.classList.contains("lines-on")).toBe(true);
    root.getBoundingClientRect = () => {
      throw new Error("boom");
    };
    expect(() => tick(100)).not.toThrow();
    expect(root.classList.contains("lines-on")).toBe(false);
    expect(FakeResizeObserver.all[0]?.disconnect).toHaveBeenCalled();
  });
});
