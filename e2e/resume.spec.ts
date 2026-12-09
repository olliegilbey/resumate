import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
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

type StageWindow = Window & { __stagesSeen?: string[] };

/**
 * The stages a job-description download must show, by the label of the step the
 * progress list marks `aria-current="step"`. Each must be the current step on its
 * own at some point: "analyse" no longer passes if only "select" was seen.
 */
const STAGES = [
  { name: "verify", pattern: "^verify identity" },
  { name: "analyse", pattern: "^analy[sz]e job description" },
  { name: "compile", pattern: "^compile pdf" },
] as const;

/**
 * Start recording, inside the page, the first time each stage is the current step
 * of the download progress (its `ol`, beside the `role="status"` label). A
 * transient stage cannot be missed by a poll that starts late.
 */
async function recordStages(page: Page): Promise<void> {
  await page.evaluate((stages) => {
    // eslint-disable-next-line functional/immutable-data -- a browser-side probe, not app code
    const seen: string[] = ((window as StageWindow).__stagesSeen = []);
    const scan = () => {
      const step = document.querySelector('ol > li[aria-current="step"]');
      const label = step?.textContent?.trim() ?? "";
      for (const { name, pattern } of stages) {
        if (!seen.includes(name) && new RegExp(pattern, "i").test(label)) {
          // eslint-disable-next-line functional/immutable-data -- a browser-side probe, not app code
          seen.push(name);
        }
      }
    };
    new MutationObserver(scan).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-current"],
    });
  }, STAGES);
}

test("a role profile compiles a real PDF with the WASM compiler", async ({ page }) => {
  await freshTurnstileTokens(page);
  await page.goto("/resume");
  await page.getByRole("combobox", { name: /role/i }).selectOption({ label: "GTM Engineer" });
  const downloadPromise = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("button", { name: /download pdf/i }).click();

  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

  const path = await download.path();
  const bytes = readFileSync(path);
  expect(bytes.length).toBeGreaterThan(10 * 1024);
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("%PDF");
});

/** Longer than the 10 s the loader once allowed the compiler before it gave up. */
const SLOW_COMPILER_MS = 11_000;

test("a compiler download slower than ten seconds still gives a PDF", async ({ page }) => {
  test.setTimeout(60_000);
  await freshTurnstileTokens(page);
  // The compiler is about 6.5 MB over the wire: a 5 Mbps line needs over ten seconds.
  await page.route("**/wasm/resume_wasm_bg.wasm", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SLOW_COMPILER_MS));
    await route.continue();
  });
  await page.goto("/resume");
  await page.getByRole("combobox", { name: /role/i }).selectOption({ label: "GTM Engineer" });
  const downloadPromise = page.waitForEvent("download", { timeout: 45_000 });
  await page.getByRole("button", { name: /download pdf/i }).click();

  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);
  await expect(page.getByText(/something went wrong/i)).toHaveCount(0);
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
  await recordStages(page);
  await page.getByRole("radio", { name: "Job description" }).click();
  await page
    .getByRole("textbox", { name: /job description/i })
    .fill(
      "We need an engineer who automates internal workflows, builds data pipelines and works with sales teams.",
    );
  const downloadPromise = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("button", { name: /download pdf/i }).click();

  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

  // First sightings, in the order they happened: verify, then analyse, then compile.
  const seen = await page.evaluate(() => (window as StageWindow).__stagesSeen ?? []);
  expect(seen).toEqual(STAGES.map((stage) => stage.name));
});
