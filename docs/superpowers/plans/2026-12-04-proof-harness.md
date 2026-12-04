# Proof Harness Implementation Plan (Phase 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the site an end-to-end test suite and a Lighthouse gate, run against today's design, with a recorded baseline. No visual change.

**Architecture:** A committed synthetic resume replaces the real data at build time through a Turbopack alias, switched on by one env var. Playwright and Lighthouse CI both run against `next build` + `next start` with that alias and Cloudflare's always-pass Turnstile keys. Specs select by role and accessible name, so they keep passing when the overhaul replaces the markup.

**Tech Stack:** Next.js 16 (Turbopack), `@playwright/test` 1.56, `@axe-core/playwright`, `@lhci/cli`, `just`, GitHub Actions, bun.

**Spec:** `docs/superpowers/specs/2026-12-04-design-system-overhaul-design.md` (sections Performance, Tooling, Playwright coverage, Phases item 1). The overhaul itself is the second plan: `docs/superpowers/plans/2026-12-04-proof-overhaul.md`.

## Global Constraints

- Branch `og/proof-harness`, cut from `origin/main`. It merges to `main` on its own, before the overhaul.
- No change to anything a visitor sees. No file under `app/` or `components/` changes. If a spec seems to need a hook in the page, find a role-based selector instead.
- Never bypass git hooks. Conventional Commits. No agent as co-author.
- Pre-commit has a 70 second limit. Playwright and Lighthouse never run in pre-commit.
- Max 250 effective lines per source file (tests exempt). No `console.log` outside `scripts/**`.
- TSDoc with an `@example` on every exported function and type.
- Public repo: the fixture is fictional. No real name, employer, phone or email. Phone numbers come from the reserved 555-01xx range, emails from `example.com`.
- Server fixture env, the same values `scripts/visual/server.mjs` uses: `NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA`, `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`, `CONTACT_PHONE=+15550100123`, `CONTACT_EMAIL_PERSONAL=visual-check@example.com`, `NEXT_TELEMETRY_DISABLED=1`. Never set `NEXT_PUBLIC_POSTHOG_KEY`.
- In this phase CI fails only on a regression from the recorded baseline. Known failures are listed, not fixed.
- Viewports: phone 390x664, desktop 1280x800.

## Review Focus

1. **A checkout with real data.** A developer who has run `just data-pull` runs `just e2e`. The build must still use the fixture, and must not read, move or overwrite `data/resume-data.json`. Pinned in Task 1.
2. **A stale server.** `just e2e` is run twice; the second run must not test an old build left on the port. Pinned in Task 2.
3. **Turnstile unreachable.** The always-pass keys still need Cloudflare's script. With the network blocked, flows must fail with a clear message, not hang to the 30s default. Pinned in Task 4.
4. **A flaky Lighthouse run.** One slow run of three must not fail the gate. Pinned in Task 6 (median of three).
5. **Vitest picking up Playwright specs.** `bun run test --run` must not try to run `e2e/*.spec.ts`. Pinned in Task 2.

---

## File Structure

| File                            | Responsibility                                            |
| ------------------------------- | --------------------------------------------------------- |
| `scripts/e2e/gen-fixture.mjs`   | Deterministic generator for the synthetic resume          |
| `e2e/fixtures/resume-data.json` | The generated fixture (committed)                         |
| `next.config.ts`                | Adds the `RESUME_DATA_FIXTURE` alias                      |
| `scripts/e2e/env.mjs`           | The fixture env, shared with `scripts/visual/server.mjs`  |
| `scripts/e2e/serve.mjs`         | Build with the fixture, then `next start` on a given port |
| `playwright.config.ts`          | Projects, web server, timeouts                            |
| `e2e/support/routes.ts`         | The route list and shared helpers                         |
| `e2e/*.spec.ts`                 | One spec file per concern (see Tasks 3 to 5)              |
| `e2e/baseline/axe-known.json`   | Known axe violations in today's UI                        |
| `lighthouserc.cjs`              | Lighthouse CI collection and assertions                   |
| `docs/perf/baseline-2026-12.md` | The recorded baseline                                     |

---

### Task 1: Synthetic fixture and build alias

**Files:**

- Create: `scripts/e2e/gen-fixture.mjs`, `e2e/fixtures/resume-data.json`
- Modify: `next.config.ts`, `package.json` (script `fixture:gen`), `justfile` (recipe `fixture-gen`)
- Test: `lib/__tests__/e2e-fixture.test.ts`

**Interfaces:**

- Produces: env var `RESUME_DATA_FIXTURE=1` makes every `@/data/resume-data.json` import resolve to `e2e/fixtures/resume-data.json`. Fixture person: name `Juno Halloran`, nickname `Juno`, location `Lisbon, Portugal`, tagline `Builds the tools a sales team runs on.`, linkedin `juno-halloran-example`, github `juno-example`, website `https://example.com`, calendar `https://cal.example.com/juno`, email `juno@example.com`, phone `+15550100123`. Company names: `Northwind Labs`, `Halcyon Freight`, `Paper Kite`, `Tidewater Bank`, `Quillon`, `Ember & Oak`. Role profile ids: `gtm-engineer`, `developer-relations`, `product-manager`. The tag `automation` is on at least 12 bullets and the word `pipeline` is in exactly 5 bullet descriptions (specs rely on both).

- [ ] **Step 1: Write the failing test**

```ts
import fixture from "@/e2e/fixtures/resume-data.json";
import { getSortedTags } from "@/lib/tags";

describe("e2e fixture", () => {
  const bullets = fixture.experience.flatMap((c) => c.children.flatMap((p) => p.children));
  it("has the size the budgets are measured on", () => {
    expect(fixture.experience).toHaveLength(6);
    expect(fixture.experience.filter((c) => c.children.length > 1).length).toBeGreaterThanOrEqual(
      3,
    );
    expect(bullets).toHaveLength(120);
    expect(getSortedTags(fixture)).toHaveLength(20);
  });
  it("sets the optional fields", () => {
    expect(fixture.personal.tagline).toBeTruthy();
    expect(fixture.personal.calendar).toMatch(/^https:\/\/cal\.example\.com\//);
    expect(fixture.interests.length).toBeGreaterThanOrEqual(3);
  });
  it("is fictional", () => {
    const text = JSON.stringify(fixture);
    expect(fixture.personal.email).toMatch(/@example\.com$/);
    expect(fixture.personal.phone).toMatch(/^\+1555010\d{4}$/);
    expect(text).not.toMatch(/gilbey|ollie/i);
  });
  it("gives the specs their anchors", () => {
    expect(bullets.filter((b) => b.tags.includes("automation")).length).toBeGreaterThanOrEqual(12);
    expect(bullets.filter((b) => /pipeline/i.test(b.description))).toHaveLength(5);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `bun run test --run lib/__tests__/e2e-fixture.test.ts`
Expected: FAIL, cannot resolve `@/e2e/fixtures/resume-data.json`.

- [ ] **Step 3: Write `scripts/e2e/gen-fixture.mjs`**

A seeded generator (a small mulberry32 PRNG, seed `20261204`) that writes `e2e/fixtures/resume-data.json`. It follows the field names of `data/resume-data-template.json` and adds `dateEnd` on every company and position except the most recent, plus `personal.calendar` and top-level `interests`. Bullet text is built from fixed phrase lists in the script, so the output is stable and plainly invented. Each bullet has 1 to 3 tags, a priority from 1 to 10, and every fifth bullet has a `summary`. Running it twice gives a byte-identical file.

- [ ] **Step 4: Generate, validate, and pass the test**

Run: `node scripts/e2e/gen-fixture.mjs && bun scripts/validate-compendium.mjs e2e/fixtures/resume-data.json && bun run test --run lib/__tests__/e2e-fixture.test.ts`
Expected: validation passes, 4 tests pass. If the validator rejects `calendar` or `interests`, check how `types/resume.ts` extends the generated type and whether the real data passes; the fixture must pass the same validator the real data does.

- [ ] **Step 5: Add the alias to `next.config.ts`**

```ts
// A build with RESUME_DATA_FIXTURE=1 serves the synthetic resume, whatever is in data/.
turbopack: process.env.RESUME_DATA_FIXTURE
  ? { resolveAlias: { "@/data/resume-data.json": "./e2e/fixtures/resume-data.json" } }
  : undefined,
```

- [ ] **Step 6: Prove the alias, and prove it leaves real data alone (Review Focus 1)**

Run:

```bash
echo '{"sentinel":true}' > data/resume-data.json
RESUME_DATA_FIXTURE=1 NEXT_TELEMETRY_DISABLED=1 bunx next build --turbopack
grep -rl "Juno Halloran" .next/server | head -1
cat data/resume-data.json
rm data/resume-data.json
```

Expected: the build succeeds, grep prints a path, and the sentinel file is unchanged. (Only run this where `data/resume-data.json` does not already exist. If it exists, skip the `echo` and `rm` and compare its checksum before and after instead.)

- [ ] **Step 7: Commit**

`git add scripts/e2e/gen-fixture.mjs e2e/fixtures lib/__tests__/e2e-fixture.test.ts next.config.ts package.json justfile` then `git commit -m "test(e2e): add a synthetic resume fixture and a build alias for it"`

---

### Task 2: Playwright scaffold and production server

**Files:**

- Create: `scripts/e2e/env.mjs`, `scripts/e2e/serve.mjs`, `playwright.config.ts`, `e2e/support/routes.ts`, `e2e/smoke.spec.ts`
- Modify: `scripts/visual/server.mjs` (import the env from `scripts/e2e/env.mjs`), `vitest.config.ts`, `knip.json`, `justfile`, `package.json`, `.gitignore`

**Interfaces:**

- Produces:
  - `scripts/e2e/env.mjs`: `export const FIXTURE_ENV` (the five values in Global Constraints).
  - `scripts/e2e/serve.mjs`: `node scripts/e2e/serve.mjs --port <n>` builds with `RESUME_DATA_FIXTURE=1` and `FIXTURE_ENV`, then runs `next start -p <n>`. It always rebuilds. It runs `next build` directly, not `bun run build`, so the `prebuild` gist fetch never runs.
  - `e2e/support/routes.ts`: `export const ROUTES = ["/", "/resume", "/resume/view", "/videos", "/found/jacket"] as const;` and `export async function collectConsoleErrors(page: Page): Promise<string[]>` (attach before navigation; returns the live array of `console.error` texts and `pageerror` messages).
  - Playwright projects named `phone` (390x664, `isMobile: true`, `hasTouch: true`) and `desktop` (1280x800). Both Chromium.
  - `just e2e *ARGS` runs `bunx playwright test {{ARGS}}`.

- [ ] **Step 1: Write `e2e/smoke.spec.ts`**

```ts
import { expect, test } from "@playwright/test";

test("the fixture is what is being served", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Juno");
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `bunx playwright install chromium && bunx playwright test e2e/smoke.spec.ts`
Expected: FAIL, no config and no server.

- [ ] **Step 3: Write `scripts/e2e/env.mjs` and `scripts/e2e/serve.mjs`, and point `scripts/visual/server.mjs` at the shared env**

- [ ] **Step 4: Write `playwright.config.ts`**

Decisions: `testDir: "e2e"`, `fullyParallel: true`, `retries: process.env.CI ? 1 : 0`, `timeout: 30_000`, `expect.timeout: 7_000`, `use.baseURL: "http://localhost:3100"`, `use.trace: "retain-on-failure"`, reporter `list` plus `html` (never opened automatically). `webServer: { command: "node scripts/e2e/serve.mjs --port 3100", url: "http://localhost:3100", timeout: 240_000, reuseExistingServer: false }`. `reuseExistingServer` is always false: a second run must rebuild rather than test whatever is on the port (Review Focus 2). If the port is busy the run fails at once with Playwright's own message.

- [ ] **Step 5: Keep Vitest and knip out of `e2e/` (Review Focus 5)**

In `vitest.config.ts` add `exclude: [...configDefaults.exclude, "e2e/**"]` under `test`. In `knip.json` add `"playwright": { "config": "playwright.config.ts", "entry": ["e2e/**/*.spec.ts"] }` and `"entry": ["scripts/e2e/*.mjs"]` if knip reports them unused. Add `playwright-report/`, `test-results/` and `.lighthouseci/` to `.gitignore`.

- [ ] **Step 6: Run the smoke test, the unit tests and knip**

Run: `just e2e e2e/smoke.spec.ts && bun run test --run && bun run deadcode`
Expected: 2 passed (one per project); Vitest's file count is unchanged from before this task plus the fixture test; knip clean.

- [ ] **Step 7: Commit**

`git commit -m "test(e2e): add playwright against a production build with fixture data"`

---

### Task 3: Page-level specs

**Files:**

- Create: `e2e/routes.spec.ts`, `e2e/nav.spec.ts`, `e2e/theme.spec.ts`, `e2e/no-js.spec.ts`

**Interfaces:**

- Consumes: `ROUTES`, `collectConsoleErrors` from Task 2.
- Produces: nothing later tasks import.

Each spec runs in both projects unless it says otherwise. Selectors are roles and names only.

- [ ] **Step 1: `e2e/routes.spec.ts`** — for each route: the response is 200; `collectConsoleErrors` is empty after `networkidle`; `document.documentElement.scrollWidth <= window.innerWidth`; there is exactly one `h1`. One more test, phone project only: on `/`, the `h1` and the button named `/get contact card/i` are both inside the first 664px (`boundingBox().y + height <= 664`).

- [ ] **Step 2: `e2e/nav.spec.ts`** — for each of `/`, `/resume`, `/resume/view`, `/videos`: inside `getByRole("navigation")`, at most one link has `aria-current="page"`, and on the three non-home routes exactly one does and its `href` equals the route. (Home has a nav link today and will not after the overhaul, so home asserts "at most one".) Clicking the nav link named `/experience/i` lands on `/resume/view`.

- [ ] **Step 3: `e2e/theme.spec.ts`** — four tests on `/`:
  - `colorScheme: "dark"` → `html` has class `dark` on first paint. Assert with `page.addInitScript` recording `document.documentElement.className` at `DOMContentLoaded`, so a late class (a flash) fails.
  - `colorScheme: "light"` → no `dark` class.
  - Clicking the toggle (the one `button` in the navigation) flips the class.
  - After the flip, `page.reload()` keeps it, and `localStorage["theme-override"]` is set.

- [ ] **Step 4: `e2e/no-js.spec.ts`** — `test.use({ javaScriptEnabled: false })`. For each route, the `h1` is visible and `main` has more than 40 characters of text. On `/resume/view`, the text `Northwind Labs` is visible.

- [ ] **Step 5: Run**

Run: `just e2e e2e/routes.spec.ts e2e/nav.spec.ts e2e/theme.spec.ts e2e/no-js.spec.ts`
Expected: all pass. A failure here is a real defect in today's site or a wrong assumption. Do not weaken an assertion to get green: if today's site truly fails one, mark that single test `test.fixme` with a comment saying what fails, and list it in the baseline doc in Task 6.

- [ ] **Step 6: Commit**

`git commit -m "test(e2e): cover routes, nav, day and night, and no-javascript rendering"`

---

### Task 4: Flow specs

**Files:**

- Create: `e2e/contact-card.spec.ts`, `e2e/explorer.spec.ts`, `e2e/resume.spec.ts`, `e2e/found.spec.ts`, `e2e/videos.spec.ts`

**Interfaces:**

- Consumes: Task 2's projects and server.
- Produces: nothing later tasks import. The overhaul plan edits `e2e/videos.spec.ts` and `e2e/explorer.spec.ts` where behaviour changes.

- [ ] **Step 1: `e2e/contact-card.spec.ts`** — click `/get contact card/i`; the dialog text `/verify you.re human/i` appears; with the always-pass key, a download starts: `const download = await page.waitForEvent("download")`, and `download.suggestedFilename()` ends in `.vcf`. Second test (Review Focus 3): `page.route("**/challenges.cloudflare.com/**", (r) => r.abort())`, open the modal, and within 15s the modal shows an error or a retry control (`getByRole("button", { name: /try again|retry/i })`); it must not sit in a spinner. If today's modal has no such state, record it as a known failure in the baseline doc and mark the test `test.fixme`.

- [ ] **Step 2: `e2e/explorer.spec.ts`** — on `/resume/view`:
  - Typing `pipeline` in the search box (`getByRole("textbox", { name: /search/i })`, falling back to `getByPlaceholder(/search/i)`) leaves exactly 5 list items or articles containing `/pipeline/i`, and `Ember & Oak` or another company with no match is gone.
  - Checking the checkbox named `/automation/i` hides at least one bullet that was visible before; unchecking restores the first count.
  - A search with no match shows `/no results/i`.
    Count bullets with one helper in the spec, `bulletCount(page)`, that counts elements holding a bullet description; write it against today's markup and note in a comment that the overhaul keeps `data-testid="bullet"` (the overhaul plan adds that attribute and switches the helper).

- [ ] **Step 3: `e2e/resume.spec.ts`** — on `/resume`:
  - Role path, real WASM: select the option `/gtm engineer/i` in the role `combobox`, click `/download pdf/i`, wait for `download` (timeout 60s), assert the filename ends `.pdf` and the file is larger than 10KB and starts with `%PDF`.
  - Job-description path, API stubbed: `page.route("**/api/resume/ai-select", ...)` fulfils after 1.5s with a body shaped like `SelectApiResponse` built from three fixture bullets; fill the textarea with 60 or more characters; click download; assert that the texts `/verify/i`, `/analy[sz]/i` and `/compil/i` each become visible at some point (poll with `expect.poll`), then a download arrives.

- [ ] **Step 4: `e2e/found.spec.ts`** — the three states in `scripts/visual/scenarios.mjs`, with the same `prepare` routes: ready shows a link named `/whatsapp/i` whose `href` starts `https://wa.me/`; loading shows `getByRole("status")`; failed shows the button `/try again/i` and the text `found@`.

- [ ] **Step 5: `e2e/videos.spec.ts`** — `/videos` has an `h1` and one element that is either an `iframe[src*="youtube-nocookie.com"]` or a button named `/play/i`. (Today it is the iframe. The overhaul plan tightens this to "no iframe until play is pressed".)

- [ ] **Step 6: Run and commit**

Run: `just e2e`
Expected: all pass, with any `fixme` listed.
`git commit -m "test(e2e): cover the contact card, explorer, resume, found and videos flows"`

---

### Task 5: Accessibility spec with a known-failures list

**Files:**

- Create: `e2e/a11y.spec.ts`, `e2e/baseline/axe-known.json`
- Modify: `package.json` (dev dependency `@axe-core/playwright`)

**Interfaces:**

- Produces: `e2e/baseline/axe-known.json` shaped `{ "<route> <mode>": ["<axe rule id>", ...] }`, with mode `day` or `night`. The overhaul plan's last task empties it.

- [ ] **Step 1: Write the spec**

For each route and each mode (`colorScheme` light and dark): run `new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()`. Let `found` be the violation ids and `known` the list for that key. Assert `found.filter((id) => !known.includes(id))` is empty (no new violation) and attach the full violation list to the test report with `testInfo.attach`. Add one keyboard test per route, desktop project: press Tab up to 40 times; every element that takes focus has a visible focus indicator, checked as `outlineStyle !== "none" && outlineWidth !== "0px"` or a non-`none` `boxShadow`.

- [ ] **Step 2: Record today's violations**

Run with `AXE_RECORD=1 just e2e e2e/a11y.spec.ts`; under that env the spec writes the found ids to `e2e/baseline/axe-known.json` instead of asserting. Read the file. Each listed rule goes in the baseline doc in Task 6 with one line on what it is.

- [ ] **Step 3: Run without the env, then commit**

Run: `just e2e e2e/a11y.spec.ts`
Expected: pass.
`git commit -m "test(e2e): add axe checks with today's known violations listed"`

---

### Task 6: Lighthouse CI and the baseline

**Files:**

- Create: `lighthouserc.cjs`, `docs/perf/baseline-2026-12.md`
- Modify: `package.json` (dev dependency `@lhci/cli`), `justfile` (recipe `lighthouse`)

**Interfaces:**

- Produces: `just lighthouse` runs `bunx lhci autorun`. `lighthouserc.cjs` exports `ci.collect`, `ci.assert.assertMatrix`, `ci.upload`. The overhaul plan's last task replaces the `assertMatrix` values with the spec's budget table.

- [ ] **Step 1: Write `lighthouserc.cjs` (collection only)**

`collect`: `startServerCommand: "node scripts/e2e/serve.mjs --port 3200"`, `startServerReadyPattern: "Ready in"`, `startServerReadyTimeout: 240000`, `url` = the five routes on port 3200, `numberOfRuns: 3`, `settings: { preset: undefined, chromeFlags: "--headless=new --no-sandbox" }` (mobile emulation is Lighthouse's default). `upload: { target: "filesystem", outputDir: ".lighthouseci" }`. No assertions yet.

- [ ] **Step 2: Measure**

Run: `just lighthouse`
Expected: 15 reports in `.lighthouseci/`. For each route take the median run and write a table in `docs/perf/baseline-2026-12.md`: Performance, Accessibility, Best Practices, SEO, LCP, CLS, TBT, total transfer size in KB, and JavaScript transfer size in KB. Add the machine it was measured on, the commit, the axe list from Task 5 with one line per rule, and any `fixme` from Tasks 3 and 4.

- [ ] **Step 3: Add regression assertions (Review Focus 4)**

`assert.assertMatrix`, one entry per route (`matchingUrlPattern`), every assertion with `aggregationMethod: "median"`:

- `categories:performance` `minScore` = baseline minus 0.05
- `categories:accessibility`, `categories:best-practices` `minScore` = baseline minus 0.02
- `categories:seo` `minScore` = baseline (not asserted for `/found/jacket`, which is `noindex`)
- `largest-contentful-paint` `maxNumericValue` = baseline times 1.25
- `cumulative-layout-shift` `maxNumericValue` = baseline plus 0.02
- `total-blocking-time` `maxNumericValue` = baseline times 1.5 plus 50
- `total-byte-weight` `maxNumericValue` = baseline times 1.1

Write the computed numbers into the file as literals, each with a comment giving the baseline it came from.

- [ ] **Step 4: Run twice**

Run: `just lighthouse && just lighthouse`
Expected: both pass. If the second fails on timing alone, widen that one tolerance and say so in the baseline doc.

- [ ] **Step 5: Commit**

`git commit -m "test(perf): add lighthouse ci with a recorded baseline"`

---

### Task 7: CI jobs, docs, and the pull request

**Files:**

- Modify: `.github/workflows/ci.yml`, `.github/workflows/CLAUDE.md`, `scripts/CLAUDE.md`, `AGENTS.md` (Daily Commands table), `docs/TESTING_STRATEGY.md`

- [ ] **Step 1: Add two jobs to `ci.yml`**

`e2e` (name `E2E`): checkout, setup-bun, `bun install --frozen-lockfile`, `bunx playwright install --with-deps chromium`, `bunx playwright test`; on failure upload `playwright-report/` with `actions/upload-artifact@v4`. `lighthouse` (name `Lighthouse`): same setup without the Playwright install, `bunx lhci autorun`; always upload `.lighthouseci/`. Neither job copies the template data: the alias needs no `data/resume-data.json`. Both set `timeout-minutes: 15`.

- [ ] **Step 2: Document**

Add `just e2e` and `just lighthouse` to the tables in `AGENTS.md` and `scripts/CLAUDE.md`. In `.github/workflows/CLAUDE.md` describe the two jobs and that they are regression gates until the overhaul merges. In `docs/TESTING_STRATEGY.md` add a short section: what the e2e suite covers, that it runs on the fixture, how to regenerate the fixture, how to re-record the axe list.

- [ ] **Step 3: Full local check**

Run: `just check && bun run test --run && just e2e && just lighthouse`
Expected: all pass.

- [ ] **Step 4: Commit, push, open the pull request**

`git commit -m "ci: run the e2e suite and lighthouse on every pull request"`, push `og/proof-harness`, open a PR to `main` titled `test: e2e and lighthouse harness with a recorded baseline`. The body links the spec and the baseline doc and lists the known failures. Merge when every check is green and no review thread is open.
