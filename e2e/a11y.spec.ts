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
          recordPart(`${testInfo.project.name}-axe-${key}`, key, found);
          return;
        }
        const known = loadKnown()[key] ?? [];
        expect(found.filter((id) => !known.includes(id))).toEqual([]);
      });
    }
  });
}

/** Describe the focused element and whether it shows a focus indicator. */
const probeFocus = async () => {
  // Focus styles transition in (even under reduced motion), so wait for them to finish first.
  await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { end: true } as const;
  if (el.tagName === "IFRAME") return { end: false, skip: true } as const;
  const style = getComputedStyle(el);
  const outline = style.outlineStyle !== "none" && style.outlineWidth !== "0px";
  const shadow = style.boxShadow !== "none";
  const text = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 50);
  const where = el.id ? `#${el.id}` : "";
  const href = el.getAttribute("href");
  const label = `<${el.tagName.toLowerCase()}${where}${href ? ` href="${href}"` : ""}> "${text}"`;
  return { end: false, skip: false, visible: outline || shadow, label } as const;
};

test.describe("keyboard focus", () => {
  test.use({ colorScheme: "light" });

  for (const route of ROUTES) {
    test(`${route}: every focused element shows an indicator`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "keyboard order is checked on desktop");
      const key = knownKey(route, "day");
      await freshTurnstileTokens(page);
      await page.goto(route);
      await settle(page);

      const hidden = new Set<string>();
      // eslint-disable-next-line functional/no-let -- a bounded Tab loop
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press("Tab");
        const probe = await page.evaluate(probeFocus);
        if (probe.end) break;
        if (!probe.skip && !probe.visible) hidden.add(probe.label);
      }

      await testInfo.attach("focus-not-visible.json", {
        body: JSON.stringify([...hidden], null, 2),
        contentType: "application/json",
      });

      // A defect of today's site is listed under the rule id `focus-not-visible`.
      const ids = hidden.size > 0 ? ["focus-not-visible"] : [];
      if (RECORDING) {
        recordPart(`${testInfo.project.name}-focus-${key}`, key, ids);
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
