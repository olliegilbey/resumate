# Baseline, December 2026

This is how the site measured before the redesign. The redesign is judged against it.

`lighthouserc.cjs` turns these numbers into regression checks. Run them with `just lighthouse`.

## How it was measured

| Item    | Value                                                                    |
| ------- | ------------------------------------------------------------------------ |
| Date    | 2026-12-04                                                               |
| Source  | GitHub Actions runs 47395877302 and 47397054896 on pull request 69       |
| Machine | GitHub-hosted `ubuntu-24.04` runner, system Google Chrome                |
| Tool    | Lighthouse CI 0.16.1, mobile emulation (Lighthouse default)              |
| Site    | Production build with the fictional fixture, served on port 3200         |
| Runs    | 3 per route in each CI run. The table shows the median of the 6 samples. |

History: the first baseline came from a busy developer machine (TBT 30 to 58 ms, LCP 911 to 918 ms). The CI numbers replaced it.

Each request in a run goes out with its own `x-real-ip`. The site limits one IP to 30 requests a minute, and one Lighthouse run makes more than that across three runs. `scripts/e2e/lighthouse-serve.mjs` adds the header.

## Scores and timings

| Route           | Perf | A11y | Best practices | SEO  | LCP (ms) | CLS   | TBT (ms) | Transfer (KB) | JavaScript (KB) |
| --------------- | ---- | ---- | -------------- | ---- | -------- | ----- | -------- | ------------- | --------------- |
| `/`             | 1    | 1    | 0.96           | 1    | 917      | 0     | 36       | 343           | 229             |
| `/resume`       | 1    | 0.98 | 0.96           | 1    | 916      | 0     | 26       | 351           | 229             |
| `/resume/view`  | 1    | 0.98 | 0.96           | 1    | 916      | 0     | 31       | 357           | 229             |
| `/videos`       | 1    | 1    | 0.92           | 1    | 916      | 0     | 34       | 1432          | 1135            |
| `/found/jacket` | 1    | 1    | 0.96           | 0.63 | 919      | 0.003 | 24       | 726           | 263             |

Notes:

- KB is 1024 bytes. Transfer is Lighthouse's total byte weight. JavaScript is the transfer size of script requests.
- `/found/jacket` is `noindex` on purpose, so its low SEO score is expected and not asserted.
- `/videos` is heavy because of the embedded YouTube player.
- A Performance score of 1 means the page is at the ceiling. The floor of 0.95 only catches real slides.
- A few single runs are slow (TBT up to 336 ms on `/`, 195 ms on `/resume/view`). The median of 6 hides them.

## Regression limits

All limits use the median of the 3 runs in one CI job.

| Check                         | Limit                                     |
| ----------------------------- | ----------------------------------------- |
| Performance                   | baseline minus 0.05                       |
| Accessibility, best practices | baseline minus 0.02                       |
| SEO                           | baseline (not checked on `/found/jacket`) |
| LCP                           | baseline times 1.25                       |
| CLS                           | baseline plus 0.02                        |
| TBT                           | baseline times 1.5 plus 50 ms             |
| Total byte weight             | baseline times 1.1                        |

No limit is widened. Each is the baseline plus the tolerance above.

## Known accessibility results

Source: the axe checks in `e2e/a11y.spec.ts` and the known list they then read (`e2e/baseline/axe-known.json`, since removed: axe is now a hard gate, with no accepted violations).

No axe rule is violated on any route, by day or night. The known list holds only keyboard focus findings.

| Where          | Element               | What it means                                                                  |
| -------------- | --------------------- | ------------------------------------------------------------------------------ |
| `/`            | Nav link "Home"       | The current-page pill has no outline and no focus ring. Focus shows no change. |
| `/resume`      | Nav link "Resume"     | Same.                                                                          |
| `/resume/view` | Nav link "Experience" | Same.                                                                          |
| `/resume/view` | Search input          | Its focus ring produces no visible style. Focus shows no change.               |
| `/videos`      | Nav link "Videos"     | Same as the nav pill.                                                          |

The other nav links show a ring on focus and pass.

Limits of the check:

- Axe reports `color-contrast` as "incomplete" on every route. It cannot read the gradient backgrounds. Contrast is unverified today.
- The YouTube iframe on `/videos` is excluded, because it is third-party.
- On `/resume/view` the keyboard walk stops at 40 presses without returning to the page start. Elements after the 40th are not checked.

## Known failing flow

One test is marked `test.fixme`: `e2e/contact-card.spec.ts`, "with Turnstile unreachable the modal offers a retry instead of a spinner". When Cloudflare's script cannot load, today's contact card modal shows no error and no retry button. It waits on a spinner.

`grep -rn "fixme" e2e/` finds only that test.
