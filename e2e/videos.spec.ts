import { expect, test } from "./support/test";

test("/videos has a heading and one video, as an embed or a play button", async ({ page }) => {
  await page.goto("/videos");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Today the embed loads straight away. After the overhaul, a play button comes first.
  const video = page
    .locator('iframe[src*="youtube-nocookie.com"]')
    .or(page.getByRole("button", { name: /play/i }));
  await expect(video).toHaveCount(1);
});
