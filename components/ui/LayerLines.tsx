"use client";

/**
 * LayerLines: starts the line runtime on each page.
 *
 * Mounted once in the root layout. It renders nothing. On mount and on every
 * route change it waits for the browser to be idle, finds the page's
 * `.lines-root`, and calls `startLines` on it, stopping the previous run.
 * The runtime then measures and draws outside React, so no frame causes a
 * render. A page without `.lines-root` gets no lines.
 *
 * @module components/ui/LayerLines
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { startLines } from "@/lib/layer-lines/runtime";

/**
 * Starts the layer lines after first paint, once per route.
 *
 * @example
 * // app/layout.tsx
 * <body>
 *   {children}
 *   <LayerLines />
 * </body>
 */
export function LayerLines() {
  const pathname = usePathname();

  useEffect(() => {
    // eslint-disable-next-line functional/no-let -- set when the idle callback runs, read on cleanup
    let stop: (() => void) | undefined;
    const run = () => {
      const root = document.querySelector<HTMLElement>(".lines-root");
      if (root) stop = startLines(root);
    };
    // Safari has no requestIdleCallback.
    const idle = typeof requestIdleCallback === "function";
    const id = idle ? requestIdleCallback(run, { timeout: 2000 }) : window.setTimeout(run, 200);
    return () => {
      if (idle) cancelIdleCallback(id);
      else clearTimeout(id);
      stop?.();
    };
  }, [pathname]);

  return null;
}
