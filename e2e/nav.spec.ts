import { expect, test } from "./support/test";

const NON_HOME = ["/resume", "/resume/view", "/videos"] as const;

test("home marks at most one nav link as current", async ({ page }) => {
  await page.goto("/");
  const current = page.getByRole("navigation").locator('a[aria-current="page"]');
  expect(await current.count()).toBeLessThanOrEqual(1);
});

for (const route of NON_HOME) {
  test(`${route} marks exactly its own nav link as current`, async ({ page }) => {
    await page.goto(route);
    const current = page.getByRole("navigation").locator('a[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("href", route);
  });
}

test("the experience link lands on /resume/view", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /experience/i })
    .click();
  await expect(page).toHaveURL(/\/resume\/view$/);
});
