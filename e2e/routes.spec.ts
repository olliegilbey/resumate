import { expect, test } from "./support/test";
import { collectConsoleErrors, ROUTES } from "./support/routes";

/** Third-party origin whose script may log in a headless browser; not the site's own code. */
const THIRD_PARTY = /challenges\.cloudflare\.com/;

for (const route of ROUTES) {
  test.describe(route, () => {
    test("responds 200, fits the screen, and has one h1", async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    });

    // FIXME: today's site logs "Failed to load resource: 404" on every route. The cause is
    // /_vercel/speed-insights/script.js, which only exists when served by Vercel, so any
    // other host (this production build included) 404s on it. Site code, not a third party.
    // Listed in the baseline doc (Task 6); the redesign should make the script conditional.
    test.fixme("logs no console errors", async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      // Turnstile (Cloudflare) may log in headless Chromium; only the site's own errors count.
      expect(errors.filter((text) => !THIRD_PARTY.test(text))).toEqual([]);
    });
  });
}

test("phone: the name and the contact card button sit above the fold", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone project only");
  await page.goto("/");
  for (const target of [
    page.getByRole("heading", { level: 1 }),
    page.getByRole("button", { name: /get contact card/i }),
  ]) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(664);
  }
});
