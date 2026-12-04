# Baseline, December 2026

This is how the site measured before the redesign, and after it. The redesign is judged against the "before" numbers.

`lighthouserc.cjs` holds each page to the design spec's budgets. They are hard gates. Run them with `just lighthouse`.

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

## Budgets

`lighthouserc.cjs` asserts the median of 3 runs per route against the spec's budgets, written as literals. A miss fails the build.

| Check             | Budget                                                       |
| ----------------- | ------------------------------------------------------------ |
| Performance       | 0.95 (0.90 on `/resume/view`)                                |
| Accessibility     | 1                                                            |
| Best practices    | 0.95                                                         |
| SEO               | 1 (not checked on `/found/jacket`)                           |
| LCP               | 2000 ms (2500 ms on `/resume/view`; `/videos` warns at 2750) |
| CLS               | 0.02                                                         |
| TBT               | 150 ms (250 ms on `/resume/view`)                            |
| Total byte weight | at or below the baseline above (home: see below)             |

Two budgets differ from the spec. Each is explained below.

### `/videos` LCP only warns

This is a deliberate deviation from the spec's LCP budget of 2000 ms. On `/videos` the LCP assertion is a warning at 2750 ms, not an error. Every other `/videos` budget is an error, including Performance at 0.95, which still gates the page.

The LCP element on `/videos` is the first poster image. In the browser it paints in the same frame as the first text: observed LCP is 60 to 151 ms in every local run. Lighthouse reports a simulated LCP instead. For an image LCP, the simulation counts every request that finished before the paint, and every script that started running before it. On a fast local network the page's async scripts all finish before the poster paints, so the simulation charges them to the LCP. On a throttled network they would arrive after the poster, which is requested at high priority.

So the simulated LCP is bimodal:

- About 2110 ms, when React's main chunk (`react-dom`, 67 KB gzipped) starts running just after the poster paints.
- About 2655 ms, when it starts just before. The simulation then adds its download and its run to the LCP path.

Which mode a run lands in is a race of a few milliseconds. 9 of 15 runs were slow. A median of 3 can land either side of any budget between the two modes, so an error gate there would fail at random. The warning at 2750 still prints if the page really slows down.

Changes tried:

| Change                                         | `/videos` LCP medians (ms) | Kept |
| ---------------------------------------------- | -------------------------- | ---- |
| Before: lazy third-party poster                | 3015                       | -    |
| Poster served from our origin, preloaded       | 2676                       | yes  |
| Plus synchronous decode                        | 2115, 2110, 2652           | yes  |
| First poster inlined as a data URI             | 2801, 2807                 | no   |
| Stylesheet inlined into the HTML (`inlineCss`) | 2111 to 2808 per run       | no   |
| Sharper 1280 px poster (`maxresdefault`)       | 2650, 2113                 | yes  |

The inline attempts made it worse: a bigger HTML document is itself on the LCP path. `inlineCss` also added 12 KB to every page. The sharper poster costs about 3 KB and lands in the same two modes. It was kept once LCP became a warning, because the 480 px one looked soft on desktop.

### Home byte weight is 248832 bytes, not 200 KB

Home is held to its median after the overhaul's byte fixes (246674 bytes) plus 2 KB, rounded up to the next 1024. The spec aims for 200 KB. Home does not meet that aim. Its transfer, by type:

| Type       | Bytes  |
| ---------- | ------ |
| Script     | 155598 |
| Font       | 62496  |
| Stylesheet | 12590  |
| Other      | 9478   |
| Document   | 6500   |

The script is the Next.js and React runtime, which every page needs. The fonts are three faces: Geist variable (29.6 KB), JetBrains Mono 400 (21.5 KB) and the latin subset of the display face (11.4 KB). Cutting further means dropping a face from the design.

## After the overhaul

Two `just lighthouse` runs on a developer machine, 2026-12-04, production build with the fictional fixture. Each value is the median of 3 runs.

| Route           | Perf       | A11y | Best practices | SEO  | LCP (ms)   | CLS    | TBT (ms) | Total bytes    |
| --------------- | ---------- | ---- | -------------- | ---- | ---------- | ------ | -------- | -------------- |
| `/`             | 1, 1       | 1    | 0.96           | 1    | 759, 757   | 0.0007 | 40, 47   | 246659, 246680 |
| `/resume`       | 1, 1       | 1    | 0.96           | 1    | 756, 756   | 0.0007 | 40, 44   | 260083, 260086 |
| `/resume/view`  | 1, 1       | 1    | 0.96           | 1    | 907, 907   | 0.001  | 36, 41   | 257802, 257801 |
| `/videos`       | 0.97, 0.99 | 1    | 0.96           | 1    | 2650, 2113 | 0.0007 | 21, 21   | 262635, 262624 |
| `/found/jacket` | 1, 1       | 1    | 0.96           | 0.63 | 758, 756   | 0.0036 | 43, 45   | 501537, 497786 |

Load average (1, 5, 15 minutes) at the start of each run: 2.27, 4.86, 3.25 and 1.36, 3.25, 2.90.

Against the baseline, every page is lighter: home by 30%, `/resume` by 28%, `/resume/view` by 29%, `/videos` by 82% (no YouTube player until a click), `/found/jacket` by 33%. Accessibility is 1 everywhere, and best practices on `/videos` rose from 0.92 to 0.96.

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

All five are fixed. `e2e/a11y.spec.ts` now asserts no axe violation and no focus failure on every route.

Limits of the check, as of the final fix wave (December 2026):

- Axe checks contrast on the paper and the card fills, but still reports `color-contrast` as "incomplete" for one to four elements a route. It cannot find their background: text under a hand-drawn mark (a pseudo element), the role select (its arrow is a background gradient), the empty search field, the arrow glyphs in the home page's links, and, by night on `/videos` and `/found/jacket`, text it finds overlapped by another element. Contrast for those few is unverified by axe.
- The YouTube iframe on `/videos` is excluded, because it is third-party.
- The keyboard walk stops at 40 presses. A route whose walk does not return to the page start within them fails the gate (`focus-walk-capped`), so no element goes unchecked. Every route ends well within it: `/resume/view`, the longest, takes 26 presses.

## Known failing flow

One test is marked `test.fixme`: `e2e/contact-card.spec.ts`, "with Turnstile unreachable the modal offers a retry instead of a spinner". When Cloudflare's script cannot load, today's contact card modal shows no error and no retry button. It waits on a spinner.

`grep -rn "fixme" e2e/` finds only that test.
