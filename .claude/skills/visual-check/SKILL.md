---
name: visual-check
description: Use when a change alters what a page looks like (layout, spacing, CSS, copy, a new page, a new component state), when the human says something looks off, sparse, cramped or broken on mobile or desktop, or when a PR needs before/after pictures.
---

# Visual check

Judge UI work by eye, in a real browser, before you hand it back. Tests prove logic. Captures prove layout.

## Capture

```sh
just visual found                       # a scenario: every state of the page
just visual /videos /resume             # any path
just visual found --base origin/main    # before/after pairs against a ref
just visual found --only mobile --dark  # narrow the matrix, add dark mode
```

The command starts its own dev server on a free port and stops it when done. The server runs on free fixtures: Cloudflare's always-pass Turnstile keys, a fake phone number, and the template resume data when the real file is absent. Third-party embeds such as YouTube load live, so their look can change between runs.

Each run replaces `.visual/`, so capture every viewport you need in one run. Captures land in `.visual/head/`, and `.visual/base/` with `--base`:

```text
<target>-<state>-<viewport>-<scheme>-<fold|full>.png
found-ready-mobile-light-fold.png
```

A plain path gets the state name `page`. `fold` is the first screen, before any scrolling. `full` is the whole page. `mobile` is 390×664 CSS px and `desktop` is 1280×800; PNGs are 2x, so halve a measured pixel size. `.visual/index.html` is a contact sheet with base beside head.

## Look

Read the PNGs. Start with `mobile` and `fold`: most visitors arrive on a phone and many never scroll.

Judge as the person the page is for:

- The first screen carries the message and the main action.
- Hierarchy is clear: one thing is biggest, one button is primary.
- Spacing has a rhythm. A screen of padding is as wrong as a cramped one.
- Text wraps well. Headlines fill their width and leave no orphan word.
- Tap targets are at least 44px tall.
- Every state reads as intended: loading, ready, failed.
- Dark mode holds up when colours changed (`--dark`).

Fix what is rough and capture again. You are done when you would ship both viewports as they stand. When the human asks only for a read, report each rough spot with the picture that shows it.

## Scenarios

A plain path captures the page once it settles. A page with states a plain load does not reach gets a scenario in `scripts/visual/scenarios.mjs`: `prepare` stubs the network to force the state, `ready` waits for the element that proves it arrived. Add the scenario in the same change as the state.

## Proof

- A visual-only change (spacing, colour, alignment) is proven by before/after captures from `--base origin/main`. It needs no new test.
- A change in behaviour still gets its failing test first.
- Show the human the pictures: embed the PNG paths in your reply.
- `.visual/` is gitignored. Describe the evidence in the PR body; keep the PNGs out of commits.

## When the output flags something

| Output                       | Meaning and fix                                                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `⚠ did not reach this state` | The `ready` wait timed out. The picture shows where the page stopped. On `base` this often means the page is new.                 |
| `⚠ console: ...`             | The page logged an error. One from a third-party iframe (YouTube, Turnstile) is noise. One from this site's code is a bug to fix. |
| `⚠ HTTP 404` or `500`        | The route is missing or the server errored. Read the picture, then run `just dev` to see the server log.                          |
| `Dev server did not start`   | `just dev` already holds this checkout. Capture it instead: `just visual /found --url http://localhost:3002`.                     |
| `No browser to capture with` | Run `bunx playwright install chromium`.                                                                                           |
