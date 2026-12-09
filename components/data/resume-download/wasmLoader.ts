/**
 * Loads the Typst compiler (WASM) into the page.
 *
 * The compiler is about 6.5 MB over the wire, so the load is slow on a slow
 * line. Two rules follow. Start it early: the download button calls
 * {@link ensureWasmLoaded} at the click, so the file arrives while the visitor
 * is verified and the bullets are chosen. End the wait on what happened, not
 * on a guess: the injected script says when it loaded or failed, and the only
 * timer is a far ceiling for a load that never answers.
 *
 * @module components/data/resume-download/wasmLoader
 */

/** Fired on `window` by the injected script once the compiler is ready. */
export const WASM_LOADED_EVENT = "resumate:wasm-loaded";

/**
 * Fired on `window` by the injected script when the load failed. `detail`
 * holds the browser's reason, such as "Failed to fetch".
 */
export const WASM_FAILED_EVENT = "resumate:wasm-failed";

/**
 * The longest one load may take, in ms. It is a ceiling for a load that hangs
 * without an error, not an estimate: the file takes about 52 s at 1 Mbps.
 */
export const WASM_LOAD_CEILING_MS = 90_000;

/** The load in flight, shared by every caller. `null` when none is running. */
let wasmLoad: Promise<void> | null = null;

/** How many loads have started. Gives each retry its own script address. */
let attempts = 0;

/**
 * The module script that loads the compiler and reports back with an event.
 *
 * It imports with `import()` inside a `try`, so a failed download of either
 * file is caught and reported. A retry asks for the glue script at a new
 * address, because a browser may remember that a module address failed.
 *
 * @param attempt - 0 for the first load, counting up for each retry.
 * @returns The script source.
 */
function loaderSource(attempt: number): string {
  const glue = attempt === 0 ? "/wasm/resume_wasm.js" : `/wasm/resume_wasm.js?attempt=${attempt}`;
  return `
    try {
      const wasm = await import('${glue}');
      await wasm.default('/wasm/resume_wasm_bg.wasm');
      wasm.init_panic_hook();
      window.__generatePdfTypst = wasm.generate_pdf_typst;
      window.__validatePayloadJson = wasm.validate_payload_json;
      window.__wasmReady = true;
      window.dispatchEvent(new Event('${WASM_LOADED_EVENT}'));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      window.dispatchEvent(new CustomEvent('${WASM_FAILED_EVENT}', { detail: reason }));
    }
  `;
}

/**
 * Run one load: inject the script, then wait for its answer or the ceiling.
 *
 * @param attempt - 0 for the first load, counting up for each retry.
 * @returns Promise that resolves when the compiler is ready, and rejects with
 *   a message for the visitor when the load failed or never answered.
 */
function loadWasm(attempt: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.type = "module";
    script.setAttribute("data-wasm-loader", "true");
    script.textContent = loaderSource(attempt);

    /** Stop listening and waiting. A failed script is removed, so a retry starts clean. */
    const settle = (failed: boolean) => {
      clearTimeout(ceiling);
      window.removeEventListener(WASM_LOADED_EVENT, onLoaded);
      window.removeEventListener(WASM_FAILED_EVENT, onFailed);
      if (failed) script.remove();
    };
    const onLoaded = () => {
      settle(false);
      resolve();
    };
    const onFailed = (event: Event) => {
      settle(true);
      console.warn("WASM load failed:", event instanceof CustomEvent ? event.detail : event);
      reject(new Error("Could not load the PDF compiler. Check your connection and try again."));
    };
    const ceiling = setTimeout(() => {
      settle(true);
      reject(new Error("The PDF compiler is taking too long to load. Please try again."));
    }, WASM_LOAD_CEILING_MS);

    window.addEventListener(WASM_LOADED_EVENT, onLoaded);
    window.addEventListener(WASM_FAILED_EVENT, onFailed);
    document.head.appendChild(script);
  });
}

/**
 * Make sure the Typst compiler is in the page, loading it if needed.
 *
 * Safe to call many times and from many places: callers that overlap share one
 * load, a call after a finished load resolves at once, and a call after a
 * failed load starts a new one. Call it early and ignore the result to warm
 * the compiler up; call it again and await it when the compiler is needed.
 *
 * @returns Promise that resolves once `window.__generatePdfTypst` is usable.
 * @throws Error with a message for the visitor when the load failed, or when
 *   it gave no answer within {@link WASM_LOAD_CEILING_MS}.
 * @example
 * ```ts
 * // At the click: start the download, and do not wait for it.
 * warmUpWasm();
 *
 * // Later, when the bullets are chosen: wait for whatever is left of it.
 * await ensureWasmLoaded();
 * const pdf = window.__generatePdfTypst?.(payloadJson, false);
 * ```
 */
export function ensureWasmLoaded(): Promise<void> {
  if (window.__wasmReady) return Promise.resolve();
  wasmLoad ??= loadWasm(attempts++).finally(() => {
    // Done either way. After a success `__wasmReady` answers the next call;
    // after a failure the next call must be free to start again.
    wasmLoad = null;
  });
  return wasmLoad;
}

/**
 * Start loading the compiler without waiting for it, and without an error to
 * handle: a failed warm-up is reported later, by the call that awaits
 * {@link ensureWasmLoaded}.
 *
 * @example
 * ```ts
 * <button onClick={() => { warmUpWasm(); openVerifyModal(); }}>Download PDF</button>
 * ```
 */
export function warmUpWasm(): void {
  void ensureWasmLoaded().catch(() => {});
}
