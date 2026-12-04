import { expect, test } from "@playwright/test";

test("the fixture is what is being served", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Juno");
});
