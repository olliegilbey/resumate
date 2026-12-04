import AxeBuilder from "@axe-core/playwright";
import {
  knownKey,
  loadKnown,
  RECORDING,
  recordPart,
  settle,
  THIRD_PARTY_FRAMES,
  type Mode,
} from "./support/axe";
import { focusShowsIndicator, indicatorOf } from "./support/focus";
import { ROUTES } from "./support/routes";
import { expect, test } from "./support/test";
import { freshTurnstileTokens } from "./support/turnstile";

const MODES: readonly { mode: Mode; colorScheme: "light" | "dark" }[] = [
  { mode: "day", colorScheme: "light" },
  { mode: "night", colorScheme: "dark" },
];

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

// Entry animations off, so the page is the same on every run.
test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const { mode, colorScheme } of MODES) {
  test.describe(`axe, ${mode}`, () => {
    test.use({ colorScheme });

    for (const route of ROUTES) {
      test(`${route} has no new violations`, async ({ page }, testInfo) => {
        const key = knownKey(route, mode);
        await freshTurnstileTokens(page);
        await page.goto(route);
        await settle(page);

        // YouTube and Cloudflare Turnstile frames are third-party: not ours to fix.
        const builder = THIRD_PARTY_FRAMES.reduce(
          (b, selector) => b.exclude(selector),
          new AxeBuilder({ page }).withTags(TAGS),
        );
        const { violations, incomplete } = await builder.analyze();
        const found = [...new Set(violations.map((v) => v.id))].sort();

        await testInfo.attach("axe-violations.json", {
          body: JSON.stringify(violations, null, 2),
          contentType: "application/json",
        });
        await testInfo.attach("axe-incomplete.json", {
          body: JSON.stringify(incomplete, null, 2),
          contentType: "application/json",
        });

        if (RECORDING) {
          recordPart(testInfo.project.name, "axe", key, found);
          return;
        }
        const known = loadKnown()[key] ?? [];
        expect(found.filter((id) => !known.includes(id))).toEqual([]);
      });
    }
  });
}

/** Before any Tab (self-contained: it runs in the browser): remember how every focusable element looks unfocused. */
const snapshotUnfocused = () => {
  const read = (el: Element) => {
    const s = getComputedStyle(el);
    return {
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      outlineColor: s.outlineColor,
      boxShadow: s.boxShadow,
    };
  };
  const map = new Map<Element, ReturnType<typeof read>>();
  document
    .querySelectorAll(
      'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable]',
    )
    .forEach((el) => map.set(el, read(el)));
  // eslint-disable-next-line functional/immutable-data -- a browser-side probe, not app code
  (window as unknown as { __unfocused: typeof map }).__unfocused = map;
};

/** Describe the focused element, with its focused and unfocused paint. */
const probeFocus = async () => {
  // For an element missing from the snapshot: blur it, read, then focus it again.
  // Defined here because this function is serialised into the browser on its own.
  const readBlurred = async (el: HTMLElement) => {
    try {
      el.blur();
      await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
      const s = getComputedStyle(el);
      const read = {
        outlineStyle: s.outlineStyle,
        outlineWidth: s.outlineWidth,
        outlineColor: s.outlineColor,
        boxShadow: s.boxShadow,
      };
      el.focus();
      return document.activeElement === el ? read : null;
    } catch {
      return null;
    }
  };
  // Focus styles transition in (even under reduced motion), so wait for them to finish first.
  await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { end: true } as const;
  if (el.tagName === "IFRAME") return { end: false, skip: true } as const;
  const s = getComputedStyle(el);
  const focused = {
    outlineStyle: s.outlineStyle,
    outlineWidth: s.outlineWidth,
    outlineColor: s.outlineColor,
    boxShadow: s.boxShadow,
  };
  const map = (window as unknown as { __unfocused: Map<Element, typeof focused> }).__unfocused;
  // A late-mounted element has no snapshot: blur it, read, re-focus. If that fails, `null` fails closed.
  const unfocused = map.get(el) ?? (await readBlurred(el as HTMLElement));
  const role = el.getAttribute("role") ?? el.tagName.toLowerCase();
  const name = (
    el.getAttribute("aria-label") ??
    el.getAttribute("placeholder") ??
    el.textContent ??
    ""
  )
    .trim()
    .slice(0, 50);
  const href = el.getAttribute("href");
  const label = `<${el.tagName.toLowerCase()}${href ? ` href="${href}"` : ""}> role=${role} name="${name}"`;
  return { end: false, skip: false, focused, unfocused, label } as const;
};

const MAX_TABS = 40;

test.describe("keyboard focus", () => {
  test.use({ colorScheme: "light" });

  for (const route of ROUTES) {
    test(`${route}: every focused element shows an indicator`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "keyboard order is checked on desktop");
      const key = knownKey(route, "day");
      await freshTurnstileTokens(page);
      await page.goto(route);
      await settle(page);

      await page.evaluate(snapshotUnfocused);
      const hidden = new Set<string>();
      const walked: string[] = [];
      // eslint-disable-next-line functional/no-let -- set when focus returns to body
      let endedOnBody = false;
      // eslint-disable-next-line functional/no-let -- a bounded Tab loop
      for (let i = 0; i < MAX_TABS; i++) {
        await page.keyboard.press("Tab");
        const probe = await page.evaluate(probeFocus);
        if (probe.end) {
          endedOnBody = true;
          break;
        }
        if (probe.skip) continue;
        // eslint-disable-next-line functional/immutable-data -- local log
        walked.push(probe.label);
        if (!probe.unfocused || !focusShowsIndicator(probe.focused, probe.unfocused)) {
          hidden.add(`${probe.label} focused=${JSON.stringify(probe.focused)}`);
        }
      }
      await testInfo.attach("focus-walk.json", {
        body: JSON.stringify({ focusedElements: walked.length, endedOnBody, walked }, null, 2),
        contentType: "application/json",
      });

      await testInfo.attach("focus-not-visible.json", {
        body: JSON.stringify([...hidden], null, 2),
        contentType: "application/json",
      });

      // A defect of today's site is listed under the rule id `focus-not-visible`.
      // A walk that used all its presses without focus returning to <body> is `focus-walk-capped`:
      // elements past the cap are unchecked, so a route that newly outgrows the cap fails the gate.
      const ids = [
        ...(hidden.size > 0 ? ["focus-not-visible"] : []),
        ...(endedOnBody ? [] : ["focus-walk-capped"]),
      ];
      if (RECORDING) {
        recordPart(testInfo.project.name, "focus", key, ids);
        return;
      }
      const known = loadKnown()[key] ?? [];
      expect(
        ids.filter((id) => !known.includes(id)),
        [...hidden].join("\n"),
      ).toEqual([]);
    });
  }
});

/** Shadow strings as Chrome prints them (and the modern spellings), with whether a layer shows. */
const SHADOW_CASES: [string, boolean][] = [
  ["none", false],
  ["rgb(59 130 246 / 0.5) 0px 0px 0px 2px", true],
  ["rgb(59 130 246 / 0) 0px 0px 0px 2px", false],
  ["oklch(0.6 0.1 250 / 0.4) 0px 0px 4px 0px", true],
  ["rgb(0, 0, 0) inset 0px 1px 0px 0px", true],
  ["rgb(0, 0, 0) 0px 0px 6px 0px", true],
  ["rgb(0, 0, 0) 0px 0px 0px 0px", false],
  ["transparent 0px 0px 4px 2px", false],
  ["rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgb(59, 130, 246) 0px 0px 0px 2px", true],
];

test("focus helper: shadow parsing table", ({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "pure helper: run once");
  const none = { outlineStyle: "none", outlineWidth: "0px", outlineColor: "rgb(0, 0, 0)" };
  for (const [boxShadow, shows] of SHADOW_CASES) {
    expect(indicatorOf({ ...none, boxShadow }) !== "", boxShadow).toBe(shows);
  }
});

test("focus helper: only a visible change of its own counts", ({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "pure helper: run once");
  const none = { outlineStyle: "none", outlineWidth: "0px", outlineColor: "rgb(0, 0, 0)" };
  // Tailwind's idle ring (all layers invisible) next to a real 2px ring, as Chrome prints them.
  const idle = `rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px`;
  const ring = `rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgb(59, 130, 246) 0px 0px 0px 2px`;
  const drop = `lab(18.7964 -5.16295 -12.6775 / 0.16) 0px 4px 10px -6px`;
  expect(indicatorOf({ ...none, boxShadow: idle })).toBe("");
  expect(focusShowsIndicator({ ...none, boxShadow: ring }, { ...none, boxShadow: idle })).toBe(
    true,
  );
  expect(focusShowsIndicator({ ...none, boxShadow: drop }, { ...none, boxShadow: drop })).toBe(
    false,
  );
  const auto = { ...none, outlineStyle: "auto", outlineWidth: "1px" };
  expect(focusShowsIndicator({ ...auto, boxShadow: "none" }, { ...none, boxShadow: "none" })).toBe(
    true,
  );
  expect(
    focusShowsIndicator(
      { ...auto, outlineColor: "rgba(0, 0, 0, 0)", boxShadow: "none" },
      { ...none, boxShadow: "none" },
    ),
  ).toBe(false);
});
