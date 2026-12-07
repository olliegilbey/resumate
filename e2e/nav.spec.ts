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

test("links fetch a page on hover or focus, not on sight", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "hover is a desktop gesture");
  // Next asks for a page's server payload with an `_rsc` query.
  const fetched = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.searchParams.has("_rsc")) fetched.add(url.pathname);
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect([...fetched]).toEqual([]);

  const nav = page.getByRole("navigation");
  await nav.getByRole("link", { name: "videos" }).hover();
  await expect.poll(() => fetched.has("/videos")).toBe(true);
  await nav.getByRole("link", { name: "resume", exact: true }).focus();
  await expect.poll(() => fetched.has("/resume")).toBe(true);
});

test("the nav's pages are fetched at the reader's first act, not before", async ({ page }) => {
  const fetched = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.searchParams.has("_rsc")) fetched.add(url.pathname);
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect([...fetched]).toEqual([]);

  // A small scroll: no link is hovered, touched or focused, and the nav stays on screen.
  await page.evaluate(() => window.scrollBy(0, 40));
  for (const path of ["/resume/view", "/resume", "/videos"])
    await expect.poll(() => fetched.has(path)).toBe(true);
});
