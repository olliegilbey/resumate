# Proof Overhaul Implementation Plan (Phases 2 to 7)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the glass UI on every page with the "Proof" design system: paper and ink, Ledger type, key buttons, bordered cards, and hand-drawn layer lines that run down every page.

**Architecture:** Tokens live in CSS variables mapped to Tailwind 4 utilities. Every page is built from one frame component (`Page`) that renders the sky, a stack of `Card`s and the footer card; each card carries an empty canvas. One client component mounted in the root layout finds those canvases and draws the lines outside React, from a pure, unit-tested maths module ported from the reference prototype. Pages become server components; client code is limited to the flows that need it.

**Tech Stack:** Next.js 16, React 19, TypeScript 5, Tailwind 4, CVA, `next/font`, Canvas 2D, Vitest, Playwright, Lighthouse CI.

**Spec:** `docs/superpowers/specs/2026-12-04-design-system-overhaul-design.md`. The visual reference, with working CSS for every component and the working line code, is `docs/superpowers/specs/2026-12-04-design-system-overhaul-reference.html`. Read both before any task. Where this plan says "from the reference", copy the values from that file's CSS or script.

**Depends on:** `docs/superpowers/plans/2026-12-04-proof-harness.md`, merged to `main`. Merge `main` into `og/design-system-overhaul` before Task 1.

## Global Constraints

- All work lands on `og/design-system-overhaul`. It merges to `main` once, at the end. Never push to `main`.
- Never bypass git hooks. Conventional Commits. No agent as co-author. Public repo: no PII.
- Max 250 effective lines per source file (tests exempt); split instead of disabling. No `console.log`.
- TSDoc with an `@example` on every exported function, component and type.
- Tokens, exact values: the colour table, type table, spacing steps and radii in the spec's Foundations section. Radii are `0` (cards, rows, modals) and `3px` (anything pressed or typed into); the seal is `2px`.
- No gradients, no translucency, no `backdrop-filter`, no shadows except one soft shadow on the modal.
- Blue is for focus and selection only. `wave` is for marks drawn by hand only. `seal` red appears once per page.
- Night applies under `:root.dark`. The `ThemeContext` API and the `theme-override` storage key do not change.
- Copy that changes: "Book in my Cal" becomes "Book a call". Nav links are `experience`, `resume`, `videos` as text; there is no Home link (the seal links home).
- Line constants, exact: `REST 8`, `OVER 10`, `LIFT 6`, `DEPTH 0.3`, `HERO 0.5`, both dials `1` with reduced motion; title `rest 22`, `over 34`; text cards `over 5`; footer `over 4`; narrow-page factor `min(1, (W/720)^0.75)`.
- Budgets (spec, Performance): Lighthouse mobile Performance ≥ 95 (≥ 90 on `/resume/view`), Accessibility 100, Best Practices ≥ 95, SEO 100, LCP ≤ 2.0s (2.5s), CLS ≤ 0.02, TBT ≤ 150ms (250ms). Lines: ≤ 4ms script a frame at 4x CPU slowdown, no task over 50ms while scrolling, script ≤ 3KB gzipped.
- Every task that changes what a page looks like ends with `just visual <path>` at phone and desktop, by day and by night, and the captures are read before the commit.
- After every task: `just check && bun run test --run && just e2e` pass. A spec in `e2e/` is changed only where this plan says the behaviour changes.

## Review Focus

1. **A long name or a one-word name.** The display title must wrap or shrink without horizontal scroll at 320px, and a single-word name must not leave an empty second line. Pinned in Task 9.
2. **A resume with no optional fields.** No `tagline`, `calendar`, `interests`, `linkedin` or `github` (the committed template has none of the last four): home must render with no empty card, no dangling separator and no broken link. Pinned in Task 9.
3. **A card that changes height after load** (the filter expands, a modal opens, fonts swap in, the explorer filters to nothing). The lines must re-measure; no line may be left across the middle of a card. Pinned in Task 8.
4. **A page shorter than the screen, and a page 20 screens long.** Lines reach the bottom of the page in both; memory stays bounded on the long one. Pinned in Task 8.
5. **Canvas unavailable or throwing** (old browser, `getContext` returns null, a privacy extension). The page must stay complete and silent: no error, no blank cards. Pinned in Task 8.

---

## File Structure

| File                                                                                                                                                                                          | Responsibility                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `app/styles/tokens.css`                                                                                                                                                                       | Colour, type, radius tokens for day and night; `@theme inline` mapping   |
| `app/styles/base.css`                                                                                                                                                                         | Body, selection, focus, `.card`, `.ply`, placement rules, reduced motion |
| `app/styles/hand.css`                                                                                                                                                                         | Generated: six hand-stroke masks as CSS variables                        |
| `app/fonts.ts`                                                                                                                                                                                | The three `next/font` faces                                              |
| `scripts/gen-hand-strokes.mjs`                                                                                                                                                                | Generates `app/styles/hand.css`                                          |
| `components/ui/Seal.tsx` `Button.tsx` `TextLink.tsx` `Field.tsx` `Checkbox.tsx` `Segmented.tsx` `Tag.tsx` `Card.tsx` `Modal.tsx` `RouteRow.tsx` `Progress.tsx` `Footer.tsx` `ThemeToggle.tsx` | One component each, as the spec's Components table                       |
| `components/ui/Page.tsx`                                                                                                                                                                      | The frame of every page: sky, title, cards, footer card, tail            |
| `components/ui/Navbar.tsx`, `NavLinks.tsx`                                                                                                                                                    | Server nav shell; client active-link state                               |
| `components/ui/LayerLines.tsx`                                                                                                                                                                | Client component. Starts and stops the line runtime                      |
| `lib/layer-lines/field.ts`                                                                                                                                                                    | Pure maths: envelope, the line ladder, the wave, card depth              |
| `lib/layer-lines/brush.ts`                                                                                                                                                                    | Pure: the pool of stroke outlines                                        |
| `lib/layer-lines/draw.ts`                                                                                                                                                                     | Draws one canvas for one frame                                           |
| `lib/layer-lines/runtime.ts`                                                                                                                                                                  | Measures the DOM, sizes canvases, runs the loop                          |
| `lib/tag-hue.ts`                                                                                                                                                                              | Stable mapping of a tag to one of six hues                               |
| `components/data/useExplorerFilter.ts`, `CompanyCard.tsx`, `BulletRow.tsx`                                                                                                                    | Explorer pieces (replace `CompanySection`, `BulletCard`)                 |

Deleted in Task 14: `GlassPanel`, `IconBadge`, `Monogram`, `Badge`, `AIProgressIndicator`, `BulletCard`, `CompanySection`, `app/_sections/NaluCTA.tsx`, `RecruiterCTA.tsx`, `public/theme-init.js`, and their tests.

---

## Phase 2: Foundations

### Task 1: Tokens, fonts and base styles

**Files:**

- Create: `app/styles/tokens.css`, `app/styles/base.css`, `app/fonts.ts`, `lib/__tests__/tokens.test.ts`
- Modify: `app/globals.css`, `app/layout.tsx`

**Interfaces:**

- Produces: Tailwind utilities from `@theme inline`: colours `paper sheet well ink ink-2 ink-3 rule rule-2 blue blue-wash seal red orange wave` (so `bg-paper`, `text-ink-2`, `border-rule-2`, ...); fonts `font-display` (Ledger), `font-sans` (Geist), `font-mono` (JetBrains Mono); radius `rounded-key` (3px). CSS variables with the same names (`--paper`, `--ink`, `--wave`, ...). Tag hue variables `--tag-<hue>` and `--tag-<hue>-wash` for `blue aqua green carp sakura violet`. Type classes `.t-display .t-h1 .t-h2 .t-lede .t-body .t-small .t-ui .t-label` with the sizes in the spec's type table. `app/fonts.ts` exports `ledger`, `geist`, `jetbrainsMono`, each with a `.variable`.

- [ ] **Step 1: Write the failing test** — `lib/__tests__/tokens.test.ts` reads `app/styles/tokens.css` as text and asserts: each of the 14 colour tokens is declared once under `:root` and once under `:root.dark` with the spec's hex values (assert `paper` `#F4F0E4`/`#16161D`, `ink` `#1F1F28`/`#DCD7BA`, `wave` `#4D699B`/`#C0A36E`, `seal` `#C84053`/`#E46876` literally, case-insensitive); all text tokens reach 4.5:1 on `paper` and on `sheet` in both modes (compute WCAG contrast in the test); the file contains no `gradient`, `backdrop-filter` or `rgba(` with alpha other than the two `rule` tokens.
- [ ] **Step 2: Run** `bun run test --run lib/__tests__/tokens.test.ts` — expected FAIL, file missing.
- [ ] **Step 3: Write `tokens.css` and `base.css`.** `rule` and `rule-2` are `color-mix(in srgb, var(--ink) 14%, transparent)` and `42%`. `base.css` sets the body to `paper`/`ink`/Geist, `::selection` to `blue-wash`, a global `:focus-visible` of `2px solid var(--blue)` with `3px` offset, and the reduced-motion rule that removes transitions. `globals.css` keeps its Tailwind import and `@variant dark`, imports the two new files first, and deletes the body gradient blobs (lines 367 to 398 today). The old glass and tag rules stay until Task 14 so unconverted pages keep rendering.
- [ ] **Step 4: Write `app/fonts.ts`** with `next/font/google`: `Ledger` (weight 400, `display: "swap"`, preload), `Geist` (preload), `JetBrains_Mono` (`preload: false`). All latin subset, `adjustFontFallback` left on. Apply the three variables on `<body>` in `layout.tsx` and drop `Geist_Mono`. If `next/font/google` has no `Ledger` export, download `Ledger-Regular.ttf` and `OFL.txt` from the google/fonts repository into `app/fonts/` and use `next/font/local`.
- [ ] **Step 5: Run** the token test, `just check`, and `just e2e e2e/routes.spec.ts` — expected PASS, and CLS in the routes spec's trace does not rise.
- [ ] **Step 6: Commit** `feat(ui): add the proof tokens, type scale and fonts`

### Task 2: Hand strokes and TextLink

**Files:**

- Create: `scripts/gen-hand-strokes.mjs`, `app/styles/hand.css`, `components/ui/TextLink.tsx`, `components/__tests__/TextLink.test.tsx`, `lib/__tests__/hand-strokes.test.ts`

**Interfaces:**

- Produces: CSS variables `--hand-1` to `--hand-6`, each a `url("data:image/svg+xml,...")` mask; classes `.hand-1` to `.hand-6` that set `--hand`; `.hand-mark` (a `::after` 5px tall under the text, `background: var(--wave)`, masked by `--hand`). `TextLink` props: `{ href: string; external?: boolean; wrap?: boolean; className?: string; children: ReactNode }`. It renders `next/link` for internal hrefs and `<a target="_blank" rel="noopener noreferrer">` plus a mono `↗` for external. Text is ink, Geist 500, `white-space: nowrap`; the stroke class is picked from a hash of the link's text, so it is stable. With `wrap`, it wraps and uses `text-decoration: underline` in `--wave` instead of the mask.

- [ ] **Step 1: Failing tests.** `hand-strokes.test.ts`: `app/styles/hand.css` declares six `--hand-N` variables; running the generator's exported `handStroke(seed, weight)` twice gives the same string; regenerating matches the committed file byte for byte. `TextLink.test.tsx`: an external link has `target="_blank"`, a `rel` containing `noopener`, and an `aria-hidden` arrow; an internal link has neither; the same text always gets the same `hand-N` class; `wrap` removes the `hand-N` class.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Port `handStroke()` from the reference script** into `scripts/gen-hand-strokes.mjs` (it is the function of that name before the `// Layer-line wave:` marker). Seeds 1 to 6, weight 1. The script writes `hand.css` with a "generated, do not edit" header. Add `just hand-strokes`.
- [ ] **Step 4: Write `TextLink`** and the `.hand-mark` rules: hover turns the mark to `--ink`; `:focus-visible` uses the global blue outline.
- [ ] **Step 5: Run tests, commit** `feat(ui): add hand-drawn link underlines`

### Task 3: Seal, Button and favicon

**Files:**

- Create: `components/ui/Seal.tsx`, `components/__tests__/Seal.test.tsx`, `app/fonts/Ledger-Regular.ttf`, `app/fonts/OFL.txt`
- Modify: `components/ui/Button.tsx`, `components/__tests__/Button.test.tsx`, `app/icon.tsx`

**Interfaces:**

- Produces: `Seal` props `{ initials: string; size?: number }` (default 28; `seal` fill, 2px radius, Ledger 14px, `aria-hidden`). `initialsOf(name: string): string` exported from `lib/utils.ts` (first letters of up to two words, upper case). `Button` keeps `as`, `href`, `target`, `rel`, `download`, `type` behaviour; `variant` is now `"primary" | "secondary" | "quiet"`, `size` is `"md" | "lg"` (40px, 48px). Call sites using `outline`, `gradient`, `aqua` or `sm` are updated in the task that converts their page; until then map `outline`→`secondary`, `gradient`→`primary`, `aqua`→`secondary`, `sm`→`md` at the call site in this task so the build stays green.

- [ ] **Step 1: Failing tests.** Button: keeps the two existing type tests; drops the aqua class test; adds: `primary` has classes `bg-ink text-paper`; every variant has a 2px bottom edge class and `active:translate-y-[2px]`; `motion-reduce:` removes the transform; no class contains `backdrop` or `gradient`. Seal: renders the initials, is `aria-hidden`. `initialsOf("Juno Halloran") === "JH"`, `initialsOf("Cher") === "C"`, `initialsOf("a b c") === "AB"`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Rewrite `Button` with CVA from the reference `.btn` rules.** One element, no layered spans.
- [ ] **Step 4: Write `Seal`; rewrite `app/icon.tsx`** as a 32px `seal`-red square (day value `#C84053`) with the initials in Ledger, loading the committed TTF with `fetch(new URL("./fonts/Ledger-Regular.ttf", import.meta.url))`.
- [ ] **Step 5: Run tests and `just visual /`, commit** `feat(ui): add key buttons and the seal`

### Task 4: Field, Checkbox, Segmented, Tag

**Files:**

- Create: `components/ui/Field.tsx`, `Checkbox.tsx`, `Segmented.tsx`, `Tag.tsx`, `lib/tag-hue.ts`, tests for each under `components/__tests__/` and `lib/__tests__/tag-hue.test.ts`

**Interfaces:**

- Produces:
  - `Field` props `{ label: string; hint?: ReactNode; error?: string; htmlFor: string; children: ReactNode }` (mono label above, hint or red error below with `id={htmlFor + "-hint"}`); `fieldClass: string` (the shared 40px, 3px, `rule-2` border, `sheet` fill, blue focus classes) for `<input>`, `<select>` and `<textarea>`.
  - `Checkbox` props: `InputHTMLAttributes<HTMLInputElement>` minus `type`. A real `<input type="checkbox">`, 16px, checked is blue fill.
  - `Segmented<T extends string>` props `{ label: string; options: ReadonlyArray<{ value: T; label: string }>; value: T; onChange: (value: T) => void }`. Renders `role="radiogroup"` with `aria-label`, each cell `role="radio"` with `aria-checked`; arrow keys move the selection.
  - `tagHue(tag: string): TagHue` where `type TagHue = "blue" | "aqua" | "green" | "carp" | "sakura" | "violet"`; a stable string hash modulo 6.
  - `Tag` props `{ tag: string; active?: boolean; onClick?: () => void; className?: string }`. 24px, mono 11.5px, 6px tick in `--tag-<hue>`, `rule` border; active uses the wash fill and tone border. Shows `tag.replaceAll("-", " ")`. A `<button aria-pressed>` when `onClick` is set, else a `<span>`. Text is always `ink-2` or `ink`.

- [ ] **Step 1: Failing tests** for the behaviour above: `Field` wires `aria-describedby` and `aria-invalid` to the child when `error` is set (via `htmlFor`/id); `Segmented` moves with ArrowRight and wraps; `tagHue` is deterministic and the 20 tags of `e2e/fixtures/resume-data.json` cover all six hues; `Tag` is a button only with `onClick`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement from the reference CSS** (`.field`, `.check`, `.seg`, `.tag`). **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(ui): add field, checkbox, segmented control and tag`

### Task 5: Card, Page frame, Modal, Footer

**Files:**

- Create: `components/ui/Card.tsx`, `Page.tsx`, `Modal.tsx`, tests under `components/__tests__/`
- Modify: `components/ui/Footer.tsx`, `app/layout.tsx` (remove `<Footer />`; `Page` renders it)

**Interfaces:**

- Produces the DOM contract the line runtime reads (Task 8):
  - `Card` props `{ width?: number; at?: number; ink?: number; over?: number; float?: "lg"; as?: "section" | "div" | "article"; className?: string; children: ReactNode }`. With `float="lg"` the ply gets the class `ply--float-lg`: from 1024px it is `position: sticky; top: 24px; z-index: 1`, so it stays put above the lines while the page scrolls; below 1024px it is an ordinary card. Renders `<div class="ply"><canvas class="ply-lines" aria-hidden="true"></canvas><section class="card" style="--w:<width>px;--at:<at>" data-ink="<ink>" data-over="<over>">…</section></div>`. Defaults: `width 520`, `at 0`, `ink 0`, `over 10`. `.card`: `sheet` fill, `rule` border, square, padding 24px (16px below 768px), 18px at the bottom, margin-bottom 58px, the width and placement formula from the reference `.lf .card` rule, full width below 768px.
  - `Page` props `{ label?: string; title: ReactNode; titleSize?: "display" | "h1"; lede?: ReactNode; sky?: ReactNode; children: ReactNode }`. Renders `<main class="lines-root">`, then the sky ply (`<div class="ply"><canvas …/><header class="card card--bare" data-ink="-2" data-over="34" data-rest="22">` holding the mono label, the `<h1>`, the optional lede and optional `sky` content such as a search field), then `children`, then the footer inside `<Card width={470} at={0.16} ink={3} over={4}>`, then a tail ply (bare, 64px, empty) so lines run past the footer. The sky ply's margin-bottom is 104px from 768px and 96px below.
  - `Modal` props `{ open: boolean; onClose: () => void; title: string; children: ReactNode }`. A native `<dialog>` opened with `showModal()`; a card on an `ink` 40% backdrop; the one soft shadow; Esc and backdrop click call `onClose`; focus returns to the opener.
  - `Footer` props none; same text; one line, 11.5px, `ink-3`.
- CSS (in `base.css`): `.ply{position:relative}`, `.ply-lines{position:absolute;left:0;width:100%;pointer-events:none;opacity:0;transition:opacity .6s}`, `.lines-on .ply-lines{opacity:1}`, `.card{position:relative}`, `.card:has(:focus-visible){z-index:1}`.

- [ ] **Step 1: Failing tests.** Card: the canvas is `aria-hidden` and comes before the card element; `--w` and `--at` are set; `data-ink`/`data-over` carry the props. Page: exactly one `h1`; the first ply's card has `data-rest="22"`; the footer text is inside the last `.card` that has a border; the last `.ply` is empty. Modal: `open` shows the dialog with its title as accessible name; Esc calls `onClose`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(ui): add cards, the page frame and the modal`

### Task 6: Nav and day/night toggle

**Files:**

- Create: `components/ui/NavLinks.tsx`, `components/__tests__/NavLinks.test.tsx`
- Modify: `components/ui/Navbar.tsx` (becomes a server component), `components/ui/ThemeToggle.tsx`, `vitest.config.ts` (remove the Navbar and ThemeToggle coverage exclusions)

**Interfaces:**

- Produces: `Navbar` (no props): 52px strip, `paper` fill, hairline below, not sticky; the `Seal` and the name (name hidden below 640px) link home; then `NavLinks`; then `ThemeToggle`. `NavLinks` (client, no props) renders the three mono text links `experience` → `/resume/view`, `resume` → `/resume`, `videos` → `/videos`; the current one has `aria-current="page"` and the classes `hand-mark hand-2 nav-on`, and its mark draws in once over 280ms (`clip-path` animation, off under reduced motion). `ThemeToggle`: a quiet icon button; `aria-label` is `Switch to night` by day and `Switch to day` by night.

- [ ] **Step 1: Failing tests.** With `usePathname` mocked to `/resume`: only the `resume` link has `aria-current="page"`; on `/` none has. There is no link named "Home". The toggle's label follows the theme.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** unit tests and `just e2e e2e/nav.spec.ts e2e/theme.spec.ts` — PASS.
- [ ] **Step 5: `just visual /` and commit** `feat(ui): replace the glass nav with a text nav and drawn mark`

---

## Phase 3: Layer lines and Home

### Task 7: Line maths

**Files:**

- Create: `lib/layer-lines/field.ts`, `lib/layer-lines/brush.ts`, `lib/layer-lines/__tests__/field.test.ts`, `lib/layer-lines/__tests__/brush.test.ts`

**Interfaces:**

- Produces (`field.ts`), all pure, units are page pixels and seconds:

```ts
export const REST = 8,
  OVER = 10,
  LIFT = 6,
  DEPTH = 0.3,
  HERO = 0.5;
export interface Box {
  left: number;
  inkBottom: number;
  over: number;
  rest?: number;
} // a card, or the title
export interface Line {
  y: number;
  amp: number;
  alpha: number;
  phase: number;
  weight: number;
  s0: number;
  tr: number;
  skew: number;
  strip: number;
  q0: number;
}
export function envAt(u: number): number;
export function buildLines(o: { width: number; title: Box; yEnd: number; still: boolean }): Line[];
/** Height of the line above its rest at u (0 left, 1 right) and time t, in px. Never more than 1.3 * amp * envAt(u). */
export function rise(line: Line, u: number, t: number): number;
/** For each line, the index of the ply whose canvas draws it: 1 + the number of cards it passes in front of. */
export function assignPlies(
  lines: readonly Line[],
  cards: readonly Box[],
  width: number,
  still: boolean,
): number[];
```

- Produces (`brush.ts`): `export interface Stroke { q0: number; q1: number; top: Float32Array; bot: Float32Array }`, `export const FS = 2.5, POOL = 15, SPARE = 600`, `export function makePool(width: number): Stroke[][]`.

- [ ] **Step 1: Failing tests** (`field.test.ts`), using a seeded loop of 200 random layouts (widths 320 to 1920, 1 to 12 cards with random `left`, heights and gaps):

```ts
it("is one field: cards do not change any line", () => {
  // buildLines takes no cards, and assignPlies returns indices only; the lines array is deep-equal before and after.
});
it("never passes its ceiling", () => {
  // for every line, 50 values of u and 50 of t: rise(l, u, t) <= 1.3 * l.amp * envAt(u) + 1e-6
});
it("stands tallest on the left and at the top", () => {
  expect(envAt(0)).toBeCloseTo(1.6, 5);
  expect(envAt(1)).toBeCloseTo(0.404, 2);
  // amp of the first line after the title's hold is released is greater than amp of the last line
});
it("is lower on a narrow page", () => {
  // same title and yEnd: every amp at width 390 equals the amp at 720 times (390/720)**0.75, within 1e-6, once past the hold
});
it("with motion off, no line in front of a card covers past its limit", () => {
  // still = true. For each card k and each line with ply index > k + 1 … i.e. drawn in front of it:
  // for u across the card's span and t = 0: line.y - rise(line, u, 0) >= card.inkBottom - card.over
});
it("with motion on, sits the first front line where DEPTH says", () => {
  // the first line in front of card k satisfies y - DEPTH*1.3*amp*envAt(uLeft) - LIFT >= inkBottom - over,
  // and the line before it does not
});
it("holds the first lines under the title by HERO, and by 1 when still", () => {
  // first line: amp <= (title.rest + title.over - LIFT) / (HERO * 1.3 * envAt(uTitle)); with still, HERO is replaced by 1
});
it("steps down the page without gaps", () => {
  /* consecutive y differ by 9..25; the last y is within 25 of yEnd */
});
```

`brush.test.ts`: `makePool(1280)` has 15 runs; every stroke has `q1 - q0 >= 2` and equal-length edges; the same width gives identical arrays; between 20% and 45% of strokes in a 1280px pool come as a dry tail (three sub-strokes sharing a start).

- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Port from the reference script.** `envAt`, the body of the `for (let y = y0, …)` loop in `layout()` (into `buildLines` and `assignPlies`), the wave block of `draw()` (into `rise`, which returns `amp * env * (s0 + tr * sea)`), and `makePool()`. Keep the constants and the hash and noise functions exactly; they are what was approved. The reference's `m` (motion scale) is `still ? 0 : 1`.
- [ ] **Step 4: Run** — PASS. **Step 5: Commit** `feat(lines): add the layer-line field as a pure module`

### Task 8: Line runtime, measured against its budgets

**Files:**

- Create: `lib/layer-lines/draw.ts`, `lib/layer-lines/runtime.ts`, `components/ui/LayerLines.tsx`, `app/dev/lines/page.tsx`, `scripts/check-lines-size.mjs`, `e2e/lines.spec.ts`, `lib/layer-lines/__tests__/runtime.test.ts`
- Modify: `app/layout.tsx` (mount `<LayerLines />` once, after `children`), `scripts/e2e/env.mjs` (add `NEXT_PUBLIC_E2E: "1"`), `justfile`, `.github/workflows/ci.yml` (run the size check in the `check` job)

**Interfaces:**

- Consumes: Task 7's functions; Task 5's DOM contract (`.lines-root`, `.ply`, `.ply-lines`, `.card`, `data-ink`, `data-over`, `data-rest`).
- Produces:
  - `draw.ts`: `export function drawPly(g: CanvasRenderingContext2D, o: { lines: readonly Line[]; pool: Stroke[][]; width: number; top: number; height: number; t: number; scrollTop: number; viewport: number; still: boolean; paper: string; ink: string }): void` (the body of the reference `draw()` for one canvas: settle, the paper fill, the bent outlines).
  - `runtime.ts`: `export function startLines(root: HTMLElement): () => void`. Returns a stop function.
  - `LayerLines` (client, no props, renders `null`): on mount and on every `usePathname()` change, after `requestIdleCallback` (fallback `setTimeout(…, 200)`), finds `.lines-root`, calls `startLines`, adds `lines-on` to it, and stops the previous run.
  - With `process.env.NEXT_PUBLIC_E2E` set, the runtime also sets `window.__lines = { freeze(ms: number | null): void; stats(): { frames: number; meanMs: number; maxMs: number }; inkOver(el: Element): number }` (`inkOver` returns how many px of the element's bottom edge region are under paper drawn by a front canvas, at the element's horizontal centre). The block is behind that env check so production builds drop it.

Runtime decisions (these are the spec's "left to the builder" items, decided here):

- **Plies are stacked down the page in DOM order.** A ply whose computed `position` is `sticky` is skipped: it is not a card to the maths and its canvas stays empty.
- **A canvas spans the full width of `.lines-root`**, whatever the width of its ply (a ply may sit in a grid column). The runtime sets its `left` and `width` in px.
- **Scroll source** is the window. Positions are measured with `offsetTop` chains relative to `.lines-root`, as the reference does.
- **Windowed canvases.** A ply's lines span from the first crest of its first line to the last trough of its last. Its canvas element is placed over that span, clipped to at most the viewport height plus half a viewport above and below, and moved only when the viewport comes within a quarter viewport of the window's edge; the move and the redraw happen in the same frame. So the canvas scrolls natively between moves, and no backing store is taller than two viewports. A ply whose span is more than one viewport off screen gets `width = height = 0`.
- **Device pixel ratio** is capped at 2.
- **Loop.** `requestAnimationFrame`, skipping frames to hold 30 a second. Stops on `visibilitychange` hidden; restarts on visible.
- **Re-measure** on: a `ResizeObserver` on `.lines-root` and on every `.card`; `document.fonts.ready`; a mode change (a `MutationObserver` on `<html class>`), which also re-reads `--paper` and `--wave`.
- **Reduced motion** (`matchMedia("(prefers-reduced-motion: reduce)")`, live): `still = true`, one frame drawn per re-measure or scroll-window move, no loop.
- **Failure is silent.** If `getContext("2d")` is null or anything in a frame throws, stop, remove `lines-on`, and do not log.

- [ ] **Step 1: Failing unit tests** (`runtime.test.ts`, jsdom with a stubbed 2D context): `startLines` on a root whose canvases return `null` from `getContext` returns a callable stop and throws nothing (Review Focus 5); the stop function disconnects observers and cancels the frame (spy on `cancelAnimationFrame`); a `ResizeObserver` callback triggers a second measure (Review Focus 3); a ply with computed `position: sticky` is left out of the cards passed to `assignPlies`.
- [ ] **Step 2: Write `app/dev/lines/page.tsx`**: calls `notFound()` unless `process.env.RESUME_DATA_FIXTURE` is set. Otherwise a `Page` titled "Lines" with 40 `Card`s of varied `width`, `at` and height (each with two paragraphs and a `Button`), about 20 screens long. A query `?short=1` renders one card.
- [ ] **Step 3: Write `e2e/lines.spec.ts`** (desktop project; each test sets its own viewport). On `/dev/lines`, at widths 390, 768, 1280 and 1920:
  - After `.lines-on` appears, some `.ply-lines` canvas in view has a pixel with alpha above 0 (read with `getImageData` in `page.evaluate`).
  - No canvas has a non-transparent pixel above the top edge of the `h1`.
  - Scrolled to the bottom, the last 40px of the page has ink (lines reach the end). The same holds on `?short=1`, where the page is shorter than the screen (Review Focus 4).
  - At every scroll stop of a full-page scroll in 20 steps, the sum of `canvas.width * canvas.height` over all canvases is at most `2 * 2 * innerWidth * innerHeight * 4` (Review Focus 4).
  - With CDP `Emulation.setCPUThrottlingRate` at 4 and a `PerformanceObserver` for `longtask`: scrolling the whole page over three seconds records no task over 50ms, and `__lines.stats().meanMs <= 4`.
  - `emulateMedia({ reducedMotion: "reduce" })`: two `toDataURL()` captures of the first visible canvas, 500ms apart, are equal.
  - Input: for `t` from 0 to 60000 in steps of 1000, `__lines.freeze(t)` until `__lines.inkOver(button) >= 3` for the first card's button (fail if none is found). Then `page.mouse.click` at the button's horizontal centre, 2px above its bottom edge, fires its click handler; and after `page.keyboard.press("Tab")` reaches it, `__lines.inkOver(button)` is 0 and its outline is visible.
  - JavaScript off (`test.use`): the page shows all 40 cards and no canvas has ink.
- [ ] **Step 4: Run** — FAIL. **Step 5: Implement `draw.ts`, `runtime.ts`, `LayerLines.tsx`.**
- [ ] **Step 6: Write `scripts/check-lines-size.mjs`**: `bun build lib/layer-lines/runtime.ts --minify --target=browser` with `NEXT_PUBLIC_E2E` undefined, gzip the output, print the size, exit 1 above 3072 bytes. Add `just lines-size`.
- [ ] **Step 7: Run and measure.** `bun run test --run lib/layer-lines && just e2e e2e/lines.spec.ts && just lines-size`. All three must pass before any later task starts. If the frame budget fails at 4x, in this order: lower the frame cap to 24, raise `SL` to 16 above 1280px, then move drawing to a worker with `OffscreenCanvas`. Record the measured numbers in `docs/perf/lines-2026-12.md`.
- [ ] **Step 8: Commit** `feat(lines): draw the layer lines on every page`

### Task 9: Home

**Files:**

- Create: `app/_sections/ContactCardButton.tsx`, `components/ui/RouteRow.tsx`, `lib/__tests__/resume-metrics.test.ts` (extend), `app/__tests__/home.test.tsx`
- Modify: `app/page.tsx` (server component), `app/_sections/AboutSection.tsx`, `app/_sections/ContactCardTurnstileModal.tsx` (use `Modal`), `lib/resume-metrics.ts`, `scripts/visual/scenarios.mjs` if a selector changed

**Interfaces:**

- Produces: `currentRole(data: ResumeData): string | null` in `lib/resume-metrics.ts` (the name of the first position of the company the explorer lists first; `null` with no experience). `ContactCardButton` (client) props `{ siteKey: string }`: the primary `lg` button "Get contact card" plus the modal and `useContactCardFlow`. `RouteRow` props `{ href: string; title: string; description: string; external?: boolean }`: serif title, one line of sans, an arrow (`→`, or `↗` when external); rows share hairlines.

Layout, top to bottom, inside `Page`:

- `label`: `currentRole` and `personal.location` joined by `·`, lower case; either part may be missing.
- `title` (`display`): the name. Two words or more break after the first word; one word stays on one line.
- `<Card width={530} at={0.86}>`: the lede (`personal.tagline`, omitted when empty), then `ContactCardButton`, "Book a call" (`secondary`, only with `personal.calendar`), then `TextLink`s `LinkedIn` and `GitHub` (each only when its handle exists).
- `<Card width={560} at={0.12} over={5}>`: `AboutSection` (summary and interests). Omitted when both are empty.
- `<Card width={420} at={0.7} ink={16} over={5}>`: route rows: Experience (`/resume/view`, "Everything I've done"), Resume (`/resume`, "A PDF built for the role"), Nalu (`https://nalu.ollie.gg`, "Duolingo for anything", external).

- [ ] **Step 1: Failing tests** (`home.test.tsx`, rendering the page with mocked data): with the full fixture, the label reads `<role> · lisbon, portugal` in lower case, and the buttons and both links are present; with the committed template (no `calendar`, `interests`; and with `linkedin`, `github`, `tagline` deleted in the test), there is no "Book a call", no `LinkedIn`/`GitHub` link, no empty `p`, and the card count is correct (Review Focus 2); a one-word name renders no `<br>` (Review Focus 1); `currentRole` cases.
- [ ] **Step 2: Add to `e2e/routes.spec.ts`**: at viewport 320x568 on `/`, no horizontal scroll (Review Focus 1). **Step 3: Run** — FAIL.
- [ ] **Step 4: Implement.** `app/page.tsx` has no `"use client"` and imports no hook. Delete the `ContactStrip`.
- [ ] **Step 5: Run** unit tests, `just e2e`, then `just visual / --dark` and `just visual /` at both sizes. Check: the first 390x664 screen holds the label, name, swell, lede and both buttons; the swell shows to the left of the first card on desktop.
- [ ] **Step 6: Commit** `feat(home): rebuild the landing page on the proof system`

---

## Phase 4: Experience

### Task 10: Explorer

**Files:**

- Create: `components/data/useExplorerFilter.ts`, `CompanyCard.tsx`, `BulletRow.tsx`, tests for each
- Modify: `components/data/DataExplorer.tsx`, `SearchBar.tsx`, `TagFilter.tsx`, their tests, `app/resume/view/page.tsx`, `e2e/explorer.spec.ts` (switch `bulletCount` to `[data-testid="bullet"]`)

**Interfaces:**

- Produces: `useExplorerFilter(data: ResumeData): { query: string; setQuery; selected: Tag[]; toggle(tag: Tag): void; clear(): void; companies: Company[]; shown: number; total: number; allBullets: BulletPoint[] }` holding today's filtering, sorting and analytics, moved out of `DataExplorer` unchanged. `CompanyCard` props `{ company: Company; onTagClick?: (tag: Tag) => void; at?: number }`. `BulletRow` props `{ bullet: BulletPoint; onTagClick?: (tag: Tag) => void }`, with `data-testid="bullet"`.

Layout:

- `Page` with `titleSize="h1"`, title "Experience", and `sky` = the search `Field` (label "search", placeholder unchanged).
- From 1024px a two-column grid: the filter card on the left (`width 240`, `float="lg"`, so it keeps its place while the companies scroll), company cards on the right. The filter card is one `Card over={5}`: one row per tag with count above zero, each a `<label>` holding a `Checkbox`, the `Tag`, and the count in mono; a quiet "Clear" button only when a filter is active. Below 1024px the rows are hidden behind a `secondary` button "Filter" (or "Filter (n)" with n active), `aria-expanded`, expanding in place.
- "n of m shown" in mono above the company cards, only when a search or filter is active. `/no results/i` text when nothing matches, in a card.
- Each company is `<CompanyCard>` in a `Card as="article" width={680}`, with `at` cycling `0.1, 0.5, 0.25, 0.4` within the main column: serif H2 name, mono dates and place with a dot leader, a 1px ink rule, one mono line per position (role and dates), the description, then `BulletRow`s in today's order (flattened, priority descending). No stars.
- `BulletRow`: two columns from 640px (tags 132px, text); stacked below, text first; hairline between rows; `summary` in Geist small `ink-2`, not italic; markdown links through `TextLink wrap`.

- [ ] **Step 1: Failing tests.** Move the existing filter, sort and analytics assertions from `DataExplorer.test.tsx` to `useExplorerFilter.test.ts` (same expectations). New: "3 of 120 shown" appears only when filtering; the filter button reads "Filter (2)" with two tags active; no element has the text "★" or an `aria-label` mentioning priority; `BulletRow` has `data-testid="bullet"`. Update `SearchBar` and `TagFilter` tests to the new markup, keeping every behavioural assertion.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** unit tests and `just e2e e2e/explorer.spec.ts e2e/lines.spec.ts e2e/a11y.spec.ts`.
- [ ] **Step 5: Re-measure the lines on this page**: run the throttled scroll test from `e2e/lines.spec.ts` against `/resume/view` (add it to that spec's route list). Must meet the same budgets.
- [ ] **Step 6: `just visual /resume/view` both modes, commit** `feat(explorer): rebuild the experience explorer on the proof system`

---

## Phase 5: Resume

### Task 11: Resume download

**Files:**

- Create: `components/ui/Progress.tsx`, `components/__tests__/Progress.test.tsx`
- Modify: `app/resume/page.tsx`, `components/data/ResumeDownload.tsx`, `resume-download/SelectionPanel.tsx`, `resume-download/TurnstileModal.tsx`, `resume-download/useDownloadExecution.ts`, their tests, `e2e/resume.spec.ts`

**Interfaces:**

- Produces: `type DownloadMode = "role" | "job"` in `resume-download/types.ts`. `ResumeDownload` holds `mode` state (default `"role"`); `isJobDescriptionMode` is `mode === "job"` everywhere, replacing the inference from text length. `SelectionPanel` gains `mode: DownloadMode; onModeChange: (mode: DownloadMode) => void` and loses `isDropdownMode`. `Progress` props `{ stages: ReadonlyArray<{ id: string; label: string }>; current: string; state?: "running" | "done" | "error"; note?: string }`: one short line per stage, stacked bottom-up, filled blue once complete, beside the current label and "step n of m"; `role="status"`. `AIProgressStage` moves to `Progress.tsx` unchanged and `TurnstileModal` maps it to the five stages (Verify identity, Analyze job description, Select relevant experience, Validate selection, Compile PDF; `retrying` shows on Validate with the retry count as `note`, in `orange`).

Layout:

- `Page` `h1` "Resume", lede "Pick a role, or paste a job description, and get a one-page PDF built for it." Then a `TextLink` "See all experience" to `/resume/view`.
- `<Card width={520} at={0.2}>`: `Segmented` ("Role profile", "Job description"); the fields for the mode (role `select`; or `textarea`, then the model `select` with its availability notes); the optional email and LinkedIn fields with the existing line as their hint; one primary `lg` "Download PDF".
- `<Card width={430} at={0.85} over={5}>`: "What is Resumate?" text, unchanged, no icon.
- The stat tiles and the centred name go. Progress and Turnstile are in `Modal`.

- [ ] **Step 1: Failing tests.** Switching to "Job description" shows the textarea and hides the role select, and the other way round; text typed in one mode is kept when switching back; in role mode, a filled job description is ignored by the request (assert the `select` API is called, not `ai-select`); in job mode under 50 characters the existing length error shows; `Progress` renders "step 2 of 5" and marks earlier stages complete. Keep every existing `ResumeDownload` and `TurnstileModal` behavioural assertion.
- [ ] **Step 2: Update `e2e/resume.spec.ts`**: the job-description test first chooses the radio named "Job description". **Step 3: Run** — FAIL. **Step 4: Implement.** **Step 5: Run** unit tests and `just e2e`.
- [ ] **Step 6: `just visual /resume` both modes, commit** `feat(resume): rebuild the download page with an explicit mode`

---

## Phase 6: Videos and Found

### Task 12: Videos

**Files:**

- Modify: `components/ui/YouTubeEmbed.tsx` (becomes a client facade), `components/__tests__/YouTubeEmbed.test.tsx`, `app/videos/page.tsx`, `e2e/videos.spec.ts`

**Interfaces:**

- Produces: `YouTubeEmbed` props unchanged (`{ videoId; title; className? }`). Before play: a `next/image` poster (`https://i.ytimg.com/vi/<id>/hqdefault.jpg`, `unoptimized`, explicit width and height, `alt=""`) under a `secondary` button named `Play: <title>`. On click: the existing nocookie iframe with the same `sandbox`, `allow` and `title`, plus `autoplay=1`, and focus moves to it.

- [ ] **Step 1: Failing tests**: no `iframe` before the click; after it, the iframe has the nocookie `src` with `autoplay=1` and the same sandbox tokens as today. In `e2e/videos.spec.ts`: no `iframe` on load; no request to any `youtube` host before the click (collect with `page.on("request")`); after pressing the play button an `iframe[src*="youtube-nocookie.com"]` exists.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** The page is `Page` `h1` "Videos" and one `<Card width={680} at={0.5} over={5}>` per video: the player, then the caption.
- [ ] **Step 4: Run, `just visual /videos`, commit** `feat(videos): load the player on click and move to the proof system`

### Task 13: Found

**Files:**

- Modify: `app/found/[[...item]]/page.tsx`, `app/found/FoundPanel.tsx`, `app/found/SaveContactCard.tsx`, their tests

**Interfaces:**

- Consumes: `Page`, `Card`, `Button`, `TextLink`, `Modal`. No prop changes to `FoundPanel` or `SaveContactCard`.

Decisions: the page is `Page` with an `h1`, and one `<Card width={420} at={0.5}>` that is the luggage tag: it keeps the eyelet (a 14px ring in `rule-2` at the top centre) and gets `border-radius: 3px` through a `card--tag` class, the one card on the site that is not square. Everything else is the system: tokens instead of `--found-*`, Ledger for the heading and the step numerals, the two pills become `Button` `primary` and `secondary` at `lg`, the failed state is plain text with a `TextLink`-styled "Try again" button, the pink dot goes, the italic signature becomes Ledger roman, and Newsreader is no longer imported. The route stays `noindex`.

- [ ] **Step 1: Update tests**: keep every behavioural assertion in `FoundPanel.test.tsx` and `SaveContactCard.test.tsx`; add that no element has a class containing `rounded-full` and that the page module does not import `Newsreader`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** unit tests, `just e2e e2e/found.spec.ts`, `just visual found` both modes.
- [ ] **Step 5: Commit** `feat(found): move the lost-and-found tag to the proof system`

---

## Phase 7: Cleanup and gates

### Task 14: Remove the old system and defer PostHog

**Files:**

- Delete: the files listed under File Structure, and their tests
- Modify: `app/globals.css`, `lib/tags.ts` and its test (remove `getTagColorClass`), `lib/posthog-client.tsx` and its test, `knip.json`, `vitest.config.ts`, `app/CLAUDE.md`, `AGENTS.md`, `.claude/CLAUDE.md`, `docs/` pages that describe the glass UI

- [ ] **Step 1: Failing tests.** `lib/__tests__/tokens.test.ts` gains: `app/globals.css` and everything it imports contain none of `.glass`, `--tag-0`, `--accent-`, `--found-`, `bg-tag-`, `backdrop-filter`, `gradient`. `posthog-client.test.tsx` gains: with the key set, `posthog.init` is not called on mount, and is called once after the idle callback fires (`requestIdleCallback` stubbed; fallback `setTimeout(…, 2000)` when it is missing); events tracked before init are sent after it.
- [ ] **Step 2: Run** — FAIL. **Step 3: Delete and edit.** `rg -n "glass|IconBadge|Monogram|GlassPanel|bg-tag-|text-aqua|bg-aqua|text-steel|slate-" app components lib` must print nothing. Update the docs to describe Proof and to point at the spec; fix the stale `theme-init.js` note in `AGENTS.md`.
- [ ] **Step 4: Run** `just check && bun run test --run && bun run deadcode && just e2e` — PASS.
- [ ] **Step 5: Commit** `refactor(ui): remove the glass system and defer analytics`

### Task 15: Turn on the hard gates and open the pull request

**Files:**

- Modify: `lighthouserc.cjs`, `e2e/baseline/axe-known.json`, `e2e/a11y.spec.ts`, `docs/perf/baseline-2026-12.md`, `docs/METRICS.md` (regenerated)

- [ ] **Step 1: Empty the axe list** (`{}`) and remove the `AXE_RECORD` branch from the spec. Run `just e2e e2e/a11y.spec.ts`. Fix every violation in the component that owns it.
- [ ] **Step 2: Replace the Lighthouse `assertMatrix`** with the spec's budget table as literal numbers, `aggregationMethod: "median"`: Performance 0.95 (0.90 for `/resume/view`), Accessibility 1, Best Practices 0.95, SEO 1 (not asserted on `/found/jacket`), LCP 2000 (2500), CLS 0.02, TBT 150 (250), and `total-byte-weight` at the Task 6 baseline for each route (every page must beat its baseline; home must also be under 204800).
- [ ] **Step 3: Run** `just lighthouse` twice. Fix what fails at its cause (font preload, image size, client bundle), never by loosening a number. Add an "After" table to `docs/perf/baseline-2026-12.md`.
- [ ] **Step 4: Whole-site visual pass.** `just visual / /resume /resume/view /videos found home-contact-modal` and the same with `--dark`, read every capture at both sizes, and fix what is rough. Check the line dials by eye on each page against the reference.
- [ ] **Step 5: Final check** `just ci && just e2e && just lighthouse && just lines-size`.
- [ ] **Step 6: Commit** `test(perf): make the lighthouse budgets and axe-clean rule hard gates`, push, and open the pull request to `main` titled `feat: proof design system and full visual overhaul`. The body links the spec, the two plans and the perf doc, and carries before and after captures of every page. Merge when every check is green and no review thread is open.
