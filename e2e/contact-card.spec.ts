import { expect, test } from "./support/test";
import { freshTurnstileTokens } from "./support/turnstile";

test.setTimeout(60_000);

test("the contact card downloads a .vcf once Turnstile passes", async ({ page }) => {
  await freshTurnstileTokens(page);
  await page.goto("/");
  await page.getByRole("button", { name: /get contact card/i }).click();
  await expect(page.getByText(/verify you.re human/i)).toBeVisible();

  // The always-pass test keys verify on their own; the page then starts the download.
  const download = await page.waitForEvent("download", { timeout: 20_000 });
  expect(download.suggestedFilename()).toMatch(/\.vcf$/i);
});

// Known failure: with Turnstile blocked, today's modal shows neither an error nor a retry control.
test.fixme("with Turnstile unreachable the modal offers a retry instead of a spinner", async ({
  page,
}) => {
  await page.route("**/challenges.cloudflare.com/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: /get contact card/i }).click();
  await expect(page.getByText(/verify you.re human/i)).toBeVisible();

  await expect(page.getByRole("button", { name: /try again|retry/i })).toBeVisible({
    timeout: 15_000,
  });
});
