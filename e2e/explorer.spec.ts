import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";

/** Count the bullets on the page (`data-testid="bullet"`), optionally only those whose text matches. */
const bulletCount = (page: Page, text?: RegExp) => {
  const bullets = page.locator('[data-testid="bullet"]');
  return (text ? bullets.filter({ hasText: text }) : bullets).count();
};

/**
 * Below 1024px the tag rows sit behind the "Filter" key: open it. Retries the
 * click until the key reports itself expanded, because a click that lands
 * before hydration does nothing. From 1024px the key is hidden and the rows show.
 */
const openFilter = async (page: Page) => {
  const key = page.getByRole("button", { name: /^Filter/ });
  if (!(await key.isVisible())) return;
  await expect(async () => {
    if ((await key.getAttribute("aria-expanded")) !== "true") await key.click();
    await expect(key).toHaveAttribute("aria-expanded", "true", { timeout: 1_000 });
  }).toPass();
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

  await openFilter(page);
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

test("from 1024px the filter card keeps its place while the companies scroll", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the card floats from 1024px");
  const card = page
    .locator(".card")
    .filter({ has: page.getByRole("heading", { name: "filter by tag" }) });
  await page.mouse.wheel(0, 4000);
  await expect.poll(async () => (await card.boundingBox())?.y).toBeCloseTo(24, 0);
  // At 1280x800 all 20 tags fit: the card's own scroll (its max-height guard) is not in use.
  const { scrollHeight, clientHeight } = await card.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
});
