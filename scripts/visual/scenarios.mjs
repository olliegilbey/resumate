/**
 * Visual scenarios: the named page states `just visual` can capture.
 *
 * A scenario is a list of states. Each state says which page to open and how
 * to get it into the condition worth looking at:
 *
 * - `path`    — page to open.
 * - `prepare` — runs before navigation. Stub or block network here to force a
 *               state (a loading spinner, an API failure).
 * - `ready`   — runs after navigation. Wait here for the element that proves
 *               the state has arrived. If it times out, the capture is still
 *               taken and flagged, so a missing page on the base ref shows up
 *               as a picture rather than a crash.
 *
 * A path with no scenario still works: `just visual /videos` captures the page
 * once it has settled. Add a scenario when a page has states that a plain load
 * does not reach.
 *
 * @example
 * // just visual found
 * // → found-ready, found-loading and found-failed, at each viewport
 */

/** @typedef {import("playwright").Page} Page */

/**
 * @typedef {object} VisualState
 * @property {string} state - Short label used in the file name.
 * @property {string} path - Path to open, e.g. "/found/jacket".
 * @property {(page: Page) => Promise<unknown>} [prepare] - Network setup before navigation.
 * @property {(page: Page) => Promise<unknown>} [ready] - Wait for the state after navigation.
 */

/** @type {Record<string, VisualState[]>} */
export const scenarios = {
  // Lost-and-found page. The dev server runs with Cloudflare's always-pass
  // Turnstile keys, so "ready" needs no stubbing.
  found: [
    {
      state: "ready",
      path: "/found/jacket",
      ready: (page) => page.getByRole("link", { name: /whatsapp/i }).waitFor(),
    },
    {
      state: "loading",
      path: "/found/jacket",
      // Hold Turnstile back so the page stays in its checking state.
      prepare: (page) => page.route("**/challenges.cloudflare.com/**", (route) => route.abort()),
      ready: (page) => page.getByRole("status").waitFor(),
    },
    {
      state: "failed",
      path: "/found/jacket",
      prepare: (page) =>
        page.route("**/api/found", (route) => route.fulfill({ status: 403, body: "{}" })),
      ready: (page) => page.getByRole("button", { name: /try again/i }).waitFor(),
    },
  ],

  // Landing page with the contact-card Turnstile modal open.
  "home-contact-modal": [
    {
      state: "open",
      path: "/",
      ready: async (page) => {
        await page.getByRole("button", { name: /get contact card/i }).click();
        await page.getByText(/verify you.re human/i).waitFor();
      },
    },
  ],

  // The explorer after a search mounts a card the page did not have: a query
  // that matches nothing, then one character fewer, which matches the last
  // company by name. From 1024px the sticky filter column holds the page's
  // height, so only the runtime's MutationObserver remeasures.
  "explorer-search": [
    {
      state: "remounted",
      path: "/resume/view",
      ready: async (page) => {
        await page.locator("main.lines-on").waitFor({ state: "attached" });
        const name = (await page.locator("main article.card h2").last().textContent()) ?? "";
        const search = page.getByPlaceholder(/search/i);
        await search.fill(`${name}zq`);
        await page.getByText("No results found").waitFor();
        await page.waitForTimeout(300);
        await search.press("Backspace");
        await search.press("Backspace");
        await page.locator("main article.card").first().waitFor();
        await page.waitForTimeout(900);
      },
    },
  ],

  // The resume page's download modal, held at its "select" stage: the
  // selection API never answers, so the progress stays on step 2.
  "resume-progress": [
    {
      state: "selecting",
      path: "/resume",
      prepare: (page) => page.route("**/api/resume/select", () => {}),
      ready: async (page) => {
        const role = page.getByRole("combobox", { name: /role/i });
        const value = await role.locator("option").nth(1).getAttribute("value");
        const download = page.getByRole("button", { name: /download pdf/i });
        // A choice made before hydration is lost: choose again until the button wakes.
        for (let i = 0; i < 40 && (await download.isDisabled()); i++) {
          await role.selectOption(value ?? "");
          await page.waitForTimeout(250);
        }
        await download.click();
        await page
          .getByRole("status")
          .filter({ hasText: /step 2 of/ })
          .waitFor();
      },
    },
  ],

  // The layer lines on the dev proof pages, once drawn and faded in (600ms).
  lines: ["/dev/lines", "/dev/frame"].map((path) => ({
    state: path.slice(5),
    path,
    ready: async (page) => {
      await page.locator("main.lines-on").waitFor({ state: "attached" });
      await page.waitForTimeout(900);
    },
  })),
};

/**
 * Turn command-line targets into the states to capture.
 *
 * @param {string[]} targets - Scenario names or paths starting with "/".
 * @returns {Array<VisualState & { target: string }>} States tagged with a file-safe target name.
 *
 * @example
 * resolveTargets(["found", "/videos"]);
 * // → three "found" states, then { target: "videos", state: "page", path: "/videos" }
 */
export function resolveTargets(targets) {
  return targets.flatMap((target) => {
    if (target.startsWith("/")) {
      const name = target.replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/gi, "-") || "home";
      return [{ target: name, state: "page", path: target }];
    }
    const states = scenarios[target];
    if (!states) {
      const known = Object.keys(scenarios).join(", ");
      throw new Error(`Unknown scenario "${target}". Known: ${known}. Or pass a path like /found.`);
    }
    return states.map((state) => ({ ...state, target }));
  });
}
