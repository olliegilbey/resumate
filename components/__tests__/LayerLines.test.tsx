/* eslint-disable functional/no-let, functional/immutable-data -- test doubles record and mutate by design */
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LayerLines } from "../ui/LayerLines";

const pathname = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

const stop = vi.hoisted(() => vi.fn());
const startLines = vi.hoisted(() => vi.fn(() => stop));
vi.mock("@/lib/layer-lines/runtime", () => ({ startLines }));

describe("LayerLines", () => {
  let idle: (() => void)[];

  beforeEach(() => {
    idle = [];
    pathname.value = "/";
    startLines.mockClear();
    stop.mockClear();
    vi.stubGlobal(
      "requestIdleCallback",
      vi.fn((cb: () => void) => idle.push(cb)),
    );
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    document.body.innerHTML = '<main class="lines-root"></main>';
  });

  afterEach(() => {
    // Unmount first: the effect's cleanup cancels its idle callback.
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("renders nothing and starts the lines when the browser is idle", () => {
    const { container } = render(<LayerLines />);
    expect(container).toBeEmptyDOMElement();
    expect(startLines).not.toHaveBeenCalled();
    idle.forEach((cb) => cb());
    expect(startLines).toHaveBeenCalledWith(document.querySelector(".lines-root"));
  });

  it("stops the previous run and starts again on a route change", () => {
    const { rerender } = render(<LayerLines />);
    idle.forEach((cb) => cb());
    pathname.value = "/resume";
    rerender(<LayerLines />);
    expect(stop).toHaveBeenCalledTimes(1);
    idle.slice(1).forEach((cb) => cb());
    expect(startLines).toHaveBeenCalledTimes(2);
  });

  it("does nothing on a page without .lines-root", () => {
    document.body.innerHTML = "";
    render(<LayerLines />);
    idle.forEach((cb) => cb());
    expect(startLines).not.toHaveBeenCalled();
  });

  it("falls back to a timeout without requestIdleCallback", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", undefined);
    render(<LayerLines />);
    vi.advanceTimersByTime(200);
    expect(startLines).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
