import { expect, test } from "./support/test";

test("/videos is a facade: no iframe and no YouTube request until play is pressed", async ({
  page,
}) => {
  const youtubeRequests: string[] = [];
  page.on("request", (request) => {
    const { hostname } = new URL(request.url());
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(hostname)) youtubeRequests.push(request.url());
  });

  await page.goto("/videos");
  await expect(page.getByRole("heading", { level: 1, name: "Videos" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);

  const play = page.getByRole("button", { name: /^Play: / });
  await expect(play).toHaveCount(1);
  // Let the page settle before checking that nothing reached YouTube.
  await page.waitForLoadState("networkidle");
  expect(youtubeRequests).toEqual([]);

  await play.focus();
  await page.keyboard.press("Enter");
  const frame = page.locator('iframe[src*="youtube-nocookie.com"]');
  await expect(frame).toHaveCount(1);
  await expect(frame).toHaveAttribute("src", /autoplay=1/);
  await expect(frame).toBeFocused();
});
