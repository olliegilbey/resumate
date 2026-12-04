import { readFileSync } from "node:fs";
import { expect, test } from "./support/test";
import { freshTurnstileTokens } from "./support/turnstile";

type Bullet = { id: string; description: string; tags: string[]; priority: number };
type Position = { id: string; name: string; dateStart: string; children: Bullet[] };
type Company = {
  id: string;
  name: string;
  location?: string;
  dateStart: string;
  children: Position[];
};
type Fixture = { experience: Company[] };

/** First three bullets of the fixture, in the shape `/api/resume/ai-select` returns. */
function selectedFromFixture() {
  const data = JSON.parse(readFileSync("e2e/fixtures/resume-data.json", "utf8")) as Fixture;
  const company = data.experience[0]!;
  const position = company.children[0]!;
  return position.children.slice(0, 3).map((bullet) => ({
    bullet,
    score: 0.9,
    companyId: company.id,
    companyName: company.name,
    companyLocation: company.location,
    companyDateStart: company.dateStart,
    positionId: position.id,
    positionName: position.name,
    positionDateStart: position.dateStart,
  }));
}

test.setTimeout(90_000);

test("a role profile compiles a real PDF with the WASM compiler", async ({ page }) => {
  await freshTurnstileTokens(page);
  await page.goto("/resume");
  await page.getByRole("combobox", { name: /role/i }).selectOption({ label: "GTM Engineer" });
  await page.getByRole("button", { name: /download pdf/i }).click();

  const download = await page.waitForEvent("download", { timeout: 60_000 });
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

  const path = await download.path();
  const bytes = readFileSync(path);
  expect(bytes.length).toBeGreaterThan(10 * 1024);
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("%PDF");
});

test("a job description shows verify, analyse and compile stages, then downloads", async ({
  page,
}) => {
  await page.route("**/api/resume/ai-select", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        selected: selectedFromFixture(),
        reasoning: "Stubbed for the e2e run.",
        jobTitle: "Automation Engineer",
        salary: null,
        metadata: { provider: "stub", duration: 1500 },
      }),
    });
  });

  await page.goto("/resume");
  await page
    .getByRole("textbox", { name: /job description|ai-powered/i })
    .fill(
      "We need an engineer who automates internal workflows, builds data pipelines and works with sales teams.",
    );
  await page.getByRole("button", { name: /download pdf/i }).click();

  const downloadPromise = page.waitForEvent("download", { timeout: 60_000 });
  for (const stage of [/verify/i, /analy[sz]/i, /compil/i]) {
    await expect
      .poll(
        () =>
          page
            .getByText(stage)
            .first()
            .isVisible()
            .catch(() => false),
        {
          timeout: 30_000,
        },
      )
      .toBe(true);
  }
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);
});
