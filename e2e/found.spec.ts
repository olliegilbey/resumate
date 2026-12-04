import { expect, test } from "./support/test";
import { freshTurnstileTokens } from "./support/turnstile";

// The three states mirror `found` in scripts/visual/scenarios.mjs.

test("ready: a WhatsApp link opens a wa.me chat", async ({ page }) => {
  await freshTurnstileTokens(page);
  await page.goto("/found/jacket");
  const link = page.getByRole("link", { name: /whatsapp/i });
  await expect(link).toBeVisible();
  expect(await link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\//);
});

test("loading: a status message shows while Turnstile is held back", async ({ page }) => {
  await page.route("**/challenges.cloudflare.com/**", (route) => route.abort());
  await page.goto("/found/jacket");
  await expect(page.getByRole("status")).toBeVisible();
});

test("failed: a refused exchange offers a retry and the written-out address", async ({ page }) => {
  await page.route("**/api/found", (route) => route.fulfill({ status: 403, body: "{}" }));
  await page.goto("/found/jacket");
  await expect(page.getByRole("button", { name: /try again/i })).toBeVisible();
  await expect(page.getByText(/found@/)).toBeVisible();
});
