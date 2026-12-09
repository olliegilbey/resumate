/**
 * Tests for the Typst compiler loader: how long it waits, and what ends the
 * wait. jsdom does not run the injected module script, so each test plays the
 * script's part by firing the event it would fire.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

type Loader = typeof import("../wasmLoader");

/** A fresh copy of the loader, so no test inherits another's load in flight. */
const freshLoader = async (): Promise<Loader> => {
  vi.resetModules();
  return import("../wasmLoader");
};

/** Every loader script now in the page. */
const loaderScripts = () => [...document.querySelectorAll('script[data-wasm-loader="true"]')];

/** Play the injected script succeeding. */
const finishLoad = (loader: Loader) => {
  window.__wasmReady = true;
  window.dispatchEvent(new Event(loader.WASM_LOADED_EVENT));
};

/** Play the injected script failing, as on a dropped connection. */
const failLoad = (loader: Loader, reason: string) => {
  window.dispatchEvent(new CustomEvent(loader.WASM_FAILED_EVENT, { detail: reason }));
};

/** How a promise stands right now: "pending", "resolved" or "rejected". */
const stateOf = async (promise: Promise<unknown>) => {
  const pending = Symbol("pending");
  return Promise.race([promise, Promise.resolve(pending)]).then(
    (value) => (value === pending ? "pending" : "resolved"),
    () => "rejected",
  );
};

describe("ensureWasmLoaded", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    delete window.__wasmReady;
    loaderScripts().forEach((script) => script.remove());
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps waiting for a slow download, well past ten seconds", async () => {
    const loader = await freshLoader();
    const load = loader.ensureWasmLoaded();

    // A 6.5 MB compiler takes over ten seconds on a 5 Mbps line.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await stateOf(load)).toBe("pending");

    finishLoad(loader);
    await expect(load).resolves.toBeUndefined();
  });

  it("injects one script for callers that overlap", async () => {
    const loader = await freshLoader();
    const early = loader.ensureWasmLoaded();
    const late = loader.ensureWasmLoaded();

    expect(loaderScripts()).toHaveLength(1);

    finishLoad(loader);
    await expect(Promise.all([early, late])).resolves.toEqual([undefined, undefined]);
  });

  it("resolves at once when the compiler is already there", async () => {
    const loader = await freshLoader();
    window.__wasmReady = true;

    await expect(loader.ensureWasmLoaded()).resolves.toBeUndefined();
    expect(loaderScripts()).toHaveLength(0);
  });

  it("fails as soon as the load fails, without waiting out a timer", async () => {
    const loader = await freshLoader();
    const load = loader.ensureWasmLoaded();
    load.catch(() => {});

    failLoad(loader, "Failed to fetch");

    await expect(load).rejects.toThrow(/could not load the PDF compiler/i);
  });

  it("starts a new load, from a new address, after a failed one", async () => {
    const loader = await freshLoader();
    const first = loader.ensureWasmLoaded();
    first.catch(() => {});
    const firstSource = loaderScripts()[0]?.textContent;
    failLoad(loader, "Failed to fetch");
    await expect(first).rejects.toThrow();

    const second = loader.ensureWasmLoaded();

    // The failed script is gone, and the new one asks for another address:
    // a browser may remember that the first address failed.
    expect(loaderScripts()).toHaveLength(1);
    expect(loaderScripts()[0]?.textContent).not.toBe(firstSource);
    finishLoad(loader);
    await expect(second).resolves.toBeUndefined();
  });

  it("gives up at the ceiling when nothing comes back", async () => {
    const loader = await freshLoader();
    const load = loader.ensureWasmLoaded();
    load.catch(() => {});

    await vi.advanceTimersByTimeAsync(loader.WASM_LOAD_CEILING_MS - 1);
    expect(await stateOf(load)).toBe("pending");

    await vi.advanceTimersByTimeAsync(1);
    await expect(load).rejects.toThrow(/taking too long/i);
  });
});
