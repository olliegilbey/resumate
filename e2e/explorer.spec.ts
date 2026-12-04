import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";

/**
 * Count the bullets on the page, optionally only those whose text matches.
 *
 * Written against today's markup: a bullet description is the `leading-7`
 * paragraph inside a bullet card. The visual overhaul keeps `data-testid="bullet"`
 * on every bullet (the overhaul plan adds that attribute and switches this helper
 * to it), so this is the one place the spec depends on markup.
 */
const bulletCount = (page: Page, text?: RegExp) => {
  const bullets = page.locator("main p.leading-7");
  return (text ? bullets.filter({ hasText: text }) : bullets).count();
};

const searchBox = (page: Page) =>
  page
    .getByRole("textbox", { name: /search/i })
    .or(page.getByPlaceholder(/search/i))
    .first();

test.beforeEach(async ({ page }) => {
  await page.goto("/resume/view");
  await expect(searchBox(page)).toBeVisible();
});

test("searching narrows the list to the matching bullets and drops other companies", async ({
  page,
}) => {
  // Hydration: wait until typing filters the list.
  await expect(page.getByText("Ember & Oak").first()).toBeVisible();
  await searchBox(page).fill("pipeline");

  await expect.poll(() => bulletCount(page)).toBe(5);
  expect(await bulletCount(page, /pipeline/i)).toBe(5);
  // Ember & Oak has no bullet that mentions a pipeline.
  await expect(page.locator("main").getByText("Ember & Oak")).toHaveCount(0);
});

test("a tag filter hides bullets, and clearing it restores them", async ({ page }) => {
  const before = await bulletCount(page);
  expect(before).toBeGreaterThan(0);

  const tag = page.getByRole("checkbox", { name: /automation/i });
  await tag.check();
  await expect.poll(() => bulletCount(page)).toBeLessThan(before);
  expect(await bulletCount(page)).toBeGreaterThanOrEqual(12);

  await tag.uncheck();
  await expect.poll(() => bulletCount(page)).toBe(before);
});

test("a search with no match says so", async ({ page }) => {
  await searchBox(page).fill("zzzxqjk");
  await expect(page.getByText(/no results/i)).toBeVisible();
  expect(await bulletCount(page)).toBe(0);
});
