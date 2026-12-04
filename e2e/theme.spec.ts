import { expect, test } from "./support/test";

/** Records the root class list at DOMContentLoaded, so a late `dark` class (a flash) is caught. */
const recordFirstPaintClass = () => {
  document.addEventListener("DOMContentLoaded", () => {
    // eslint-disable-next-line functional/immutable-data -- a browser-side probe, not app code
    (window as unknown as { __firstPaintClass: string }).__firstPaintClass =
      document.documentElement.className;
  });
};

const firstPaintClass = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __firstPaintClass: string }).__firstPaintClass);

test.describe("dark preference", () => {
  test.use({ colorScheme: "dark" });

  test("is dark on first paint", async ({ page }) => {
    await page.addInitScript(recordFirstPaintClass);
    await page.goto("/");
    expect(await firstPaintClass(page)).toMatch(/\bdark\b/);
  });
});

test.describe("light preference", () => {
  test.use({ colorScheme: "light" });

  test("has no dark class", async ({ page }) => {
    await page.addInitScript(recordFirstPaintClass);
    await page.goto("/");
    expect(await firstPaintClass(page)).not.toMatch(/\bdark\b/);
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  });

  test("the toggle flips the theme and the choice survives a reload", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/\bdark\b/);

    await page.getByRole("navigation").getByRole("button").click();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
    expect(await page.evaluate(() => localStorage.getItem("theme-override"))).not.toBeNull();
  });
});
