import { expect, test } from "./support/test";
import { ROUTES } from "./support/routes";

test.use({ javaScriptEnabled: false });

for (const route of ROUTES) {
  test(`${route} renders its heading and content without JavaScript`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const text = (await page.locator("main").innerText()).trim();
    expect(text.length).toBeGreaterThan(40);
  });
}

test("/resume/view shows the experience without JavaScript", async ({ page }) => {
  await page.goto("/resume/view");
  await expect(page.getByText("Northwind Labs").first()).toBeVisible();
});
