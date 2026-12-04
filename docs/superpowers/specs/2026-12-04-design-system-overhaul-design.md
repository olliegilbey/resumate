# Design: "Proof" design system and full visual overhaul

**Date:** 2026-12-04
**Branch:** `og/design-system-overhaul`
**Status:** Draft, awaiting approval
**Visual reference:** [`2026-12-04-design-system-overhaul-reference.html`](./2026-12-04-design-system-overhaul-reference.html)
(open it in a browser; it holds the exact CSS, the wave geometry and a home mock)

---

## Intent

Replace the site's glass-and-gradient look with one coherent design system,
applied to every page. The site should feel like late-2026 design, be clearly
Ollie's, and load faster than it does today.

The inspiration is the launch pages for frontier AI models (Anthropic's and
OpenAI's). What we take from them is their restraint: one hero moment, a narrow
reading column, hairlines instead of shadows, and colour kept for meaning.
We do not copy their look.

The system is called **Proof**. The name has three readings, and each one
shapes a decision:

- **A printer's proof.** The Great Wave off Kanagawa is a woodblock print: flat
  ink on paper, few colours, one Prussian blue. The palette stays Kanagawa.
- **A test print.** Ollie makes things. Buttons press like keys, and progress
  builds in layers like a 3D print.
- **Evidence.** The site exists to show a hiring manager what Ollie has done.

## Who it is for

Inbound career leads: recruiters and hiring managers, mostly on a phone, many
of whom never scroll. The first screen must say who this is and offer the main
action.

## Goals

1. One token set and one component set, used on every page.
2. Kanagawa colour, kept: Lotus by day, Wave by night.
3. Day and night are a quiet metaphor, not just a colour swap.
4. Every element earns its place. It tells the reader something or lets them
   do something. The only decoration is the hero wave and the seal.
5. Measurably fast, with budgets enforced in CI by Lighthouse.
6. End-to-end tested with Playwright.

## Non-goals

- The PDF template. Typst output is unchanged.
- Copy. Text still comes from `resume-data.json`. Only UI labels change.
- Data schema, API routes, scoring, selection, analytics events.
- New pages or features.

## Anti-goals

These would make the work a failure even if it shipped:

- It looks like an AI template: dark navy, glow, gradient blobs, dot grids.
- Decoration that carries no information (fake version numbers, drawing-sheet
  metadata, ornamental ticks, unexplained statistics).
- It is slower than today, or fonts cause layout shift.
- Motion that the reader has to wait for.

---

## Approaches considered

| Approach                  | What it is                                                              | Verdict                                                                           |
| ------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Proof** (chosen)        | Paper and ink from Kanagawa, serif display, one blue, a layer-line wave | Chosen by Ollie. It borrows launch-page restraint and is specific to him.         |
| OpenAI-style monochrome   | One sans, pills, grey scale, colour only in charts                      | Clean, but it could be anyone's site. Loses Kanagawa.                             |
| Anthropic-style editorial | Serif body text on warm paper, article layout throughout                | Reads well as an article. The explorer and compile pages are tools, not articles. |

---

## Decisions made by Ollie

| Decision     | Choice                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Direction    | Proof                                                                                           |
| Display face | Ledger                                                                                          |
| Hero         | A layer-line wave, shaped like the Great Wave: tall on the left, calm. "Surfing, not a storm."  |
| Modes        | Day and night, felt subtly. The gold-on-black Kanagawa print is the reference for night.        |
| Density      | Fewer elements. Each inclusion must have a purpose.                                             |
| Figures      | Headline statistics are out unless they make perfect sense to the reader. They are out for now. |
| Performance  | As fast as we can make it, tested with Playwright and Lighthouse.                               |

---

## Foundations

### Colour tokens

Day is the default look. Night applies under `:root.dark`, which keeps the
current `ThemeContext` and Tailwind `dark:` mechanism.

| Token       | Day       | Night     | Kanagawa source (day / night)    | Use                                    |
| ----------- | --------- | --------- | -------------------------------- | -------------------------------------- |
| `paper`     | `#F4F0E4` | `#16161D` | lotusWhite, lightened / sumiInk0 | Page background                        |
| `sheet`     | `#FBF8EF` | `#1F1F28` | lighter paper / sumiInk3         | Fields, grouped controls, modals       |
| `well`      | `#EAE5D5` | `#101015` | darker paper / darker ink        | Quiet-button hover, pressed tags       |
| `ink`       | `#1F1F28` | `#DCD7BA` | sumiInk3 / fujiWhite             | Text                                   |
| `ink-2`     | `#545464` | `#B1AC95` | lotusInk1 / fujiWhite, dimmed    | Secondary text                         |
| `ink-3`     | `#6B685C` | `#8D8976` | lotusGray2 / fujiGray, lifted    | Labels, placeholders                   |
| `rule`      | ink 14%   | ink 14%   |                                  | Hairlines                              |
| `rule-2`    | ink 42%   | ink 42%   |                                  | Field borders, key edges               |
| `blue`      | `#4D699B` | `#7E9CD8` | lotusBlue4 / crystalBlue         | Links, focus, selection. Nothing else  |
| `blue-wash` | `#C7D7E0` | `#223249` | lotusBlue1 / waveBlue1           | Selected tag fill, text selection      |
| `seal`      | `#C84053` | `#E46876` | lotusRed / waveRed               | The monogram only                      |
| `red`       | `#B5384A` | `#E46876` | lotusRed, darkened / waveRed     | Error text and borders only            |
| `orange`    | `#CC6D00` | `#FFA066` | lotusOrange / surimiOrange       | Warnings (retry, rate limit)           |
| `wave`      | `#4D699B` | `#C0A36E` | lotusBlue4 / boatYellow2         | Hero wave lines                        |
| `sunmoon`   | `#DE9800` | `#DCD7BA` | lotusYellow3 / fujiWhite         | Hero sun (day), moon and stars (night) |

Tag hues, six instead of today's twenty. Each has a strong tone (the 6px tick)
and a wash (the fill when the tag is an active filter):

| Hue    | Day tone / wash       | Night tone / wash     |
| ------ | --------------------- | --------------------- |
| blue   | `#4D699B` / `#C7D7E0` | `#7E9CD8` / `#223249` |
| aqua   | `#597B75` / `#D7E3D8` | `#7AA89F` / `#22332F` |
| green  | `#6F894E` / `#C9DCC0` | `#98BB6C` / `#2B3328` |
| carp   | `#836F4A` / `#F5DFA8` | `#E6C384` / `#49443C` |
| sakura | `#B35B79` / `#E6C6BC` | `#D27E99` / `#43242B` |
| violet | `#624C83` / `#D3D4DB` | `#957FB8` / `#2C2A40` |

Contrast (WCAG 2.x, measured):

- All text tokens pass AA on both `paper` and `sheet`, in both modes.
- By day, the aqua, green, carp and sakura tones are below 4.5:1 on paper.
  They are used for ticks and fills only. Tag text is always `ink-2` or `ink`.

Rules for colour:

- Blue means "you can act here". Do not use it for decoration.
- The seal red appears once per page, in the monogram.
- No gradients, no translucency, no `backdrop-filter`.

### Type

Three free faces, loaded through `next/font/google` (self-hosted, latin subset).

| Role    | Face               | Size / line                            | Notes                                         |
| ------- | ------------------ | -------------------------------------- | --------------------------------------------- |
| Display | Ledger 400         | `clamp(56px, 9vw, 96px)` / 0.98        | Tracking -0.015em. The name on home.          |
| H1      | Ledger 400         | 40 / 1.05                              | Page titles other than home                   |
| H2      | Ledger 400         | 26 / 1.15                              | Company names, section titles                 |
| Lede    | Ledger 400         | 20 / 1.42 (18 on phones)               | One sentence under a title                    |
| Body    | Geist 400          | 16 / 26 (15 / 24 on phones)            | Tracking -0.005em. `text-wrap: pretty`        |
| Small   | Geist 400          | 13 / 1.5                               | Bullet summaries, hints                       |
| UI      | Geist 500          | 14 (15 in large buttons)               | Buttons, segmented controls                   |
| Label   | JetBrains Mono 400 | 11.5 / 1.4, lowercase, tracking 0.02em | Facts: role, place, dates, tags, field labels |

Ledger has one weight and no italic. Emphasis in headings comes from size.
Where italic is needed (bullet summaries today), use Geist small in `ink-2`
instead.

### Space, shape, elevation

- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Page max width 1200px. Reading column 680px. Side padding 20px on phones,
  44px from 768px.
- Two corner radii. `0` for sheets, rows and modals. `3px` for anything you
  press or type into (buttons, fields, tags, checkboxes). The seal is 2px.
- No shadows, with one exception: a modal gets a single soft shadow so it
  reads as above the page.
- Hairlines (`rule`) separate things. Cards with gaps between them are gone.

### Motion

- State changes: 150ms ease-out on colour.
- Key press: 60ms on transform and edge.
- Progress lines fill as stages complete.
- Nothing animates on load or on scroll. The wave is still.
- `prefers-reduced-motion` removes the key travel and the fill animation.

---

## Components

The reference HTML has working CSS for each. Build them as the repo already
does: CVA variants, `cn()`, TSDoc with `@example`.

| Component         | Purpose                                 | Spec                                                                                                                                                                                                                                                                              |
| ----------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seal              | Identity. Links home. Also the favicon. | 28px square, `seal` fill, initials in Ledger 14px. Replaces `Monogram`.                                                                                                                                                                                                           |
| Button            | Actions                                 | Variants: `primary` (ink fill), `secondary` (sheet fill, `rule-2` border), `quiet` (no fill). Sizes: `md` 40px, `lg` 48px. A 2px bottom edge; on press the button moves down 2px and the edge closes. Focus: 2px blue outline, 3px offset. One primary per view. Phones use `lg`. |
| Link              | Navigation in text                      | Blue, 1px underline, 3px offset. Hover turns to ink. External links get a mono `↗`.                                                                                                                                                                                               |
| Field             | Input, select, textarea                 | 40px tall, 3px radius, `rule-2` border, `sheet` fill, mono label above. Focus: blue border and 2px blue outline. Error: `red` border and a `red` hint below.                                                                                                                      |
| Checkbox          | Binary options                          | 16px, 3px radius. Checked: blue fill.                                                                                                                                                                                                                                             |
| Segmented control | Pick one of two or three                | Cells share a hairline. Selected cell is ink fill.                                                                                                                                                                                                                                |
| Tag               | Label a bullet, filter the explorer     | 24px tall, mono 11.5px, 6px colour tick, `rule` border, no fill. Active filter: wash fill and tone border. Replaces `Badge` and the 20-colour system.                                                                                                                             |
| Sheet             | Group controls that belong together     | `sheet` fill, `rule` border, square. One variant. Replaces `GlassPanel`.                                                                                                                                                                                                          |
| Modal             | Turnstile and download flows            | A sheet on an ink 40% overlay. No blur.                                                                                                                                                                                                                                           |
| Nav               | Site navigation                         | 52px strip, `paper` fill, hairline below. Seal, name (hidden on phones), mono text links, day/night toggle. Active link has a 1px ink underline. No icons for links.                                                                                                              |
| Route row         | Home page links to the main sections    | Serif title, one line of sans description, arrow. Rows share hairlines.                                                                                                                                                                                                           |
| Company header    | Start of a company in the explorer      | Serif H2, mono role, dot leader, mono dates and place. 1px ink rule below.                                                                                                                                                                                                        |
| Bullet row        | One achievement                         | Two columns from 640px: tags (132px) and text. Stacked on phones, text first. Hairline between rows. Replaces `BulletCard`.                                                                                                                                                       |
| Progress          | Show the stage of a download            | One short line per real stage, stacked bottom-up, filling blue as stages complete, beside the current stage label and "step n of m". Replaces the icon step list.                                                                                                                 |
| Footer            | Company details                         | One line, 11.5px, `ink-3`, left-aligned to the page grid. Text unchanged.                                                                                                                                                                                                         |
| Day/night toggle  | Switch mode                             | Quiet icon button. Sun by day, moon by night. `aria-label` "Switch to night" / "Switch to day".                                                                                                                                                                                   |

Removed: `GlassPanel`, `IconBadge`, `Monogram`, the glass `Button` layers,
`.glass*` utilities, the body gradient blobs, the 20 `--tag-*` colours, the
`--accent-*` tokens, the `--found-*` tokens, and priority stars.

---

## The wave

The one illustration on the site. It appears on the home hero only.

**What it is.** Four overlapping silhouettes, each filled with horizontal
lines, like a 3D print seen layer by layer. Back to front: a far peak, a far
swell, the wave, a near swell. The wave is tall on the left with one clean
curl. Eight dots of spray fall from the lip. The far peak sits in the trough,
as Fuji does in the print.

**Day and night.** By day the lines are Prussian blue and a sun of orange
lines hangs above the peak. By night the lines are old gold, the sun becomes
a crescent moon, and nine small square stars appear. Same geometry in both.

**Composition.** The name is the print's title cartouche: top-left. The back
of the wave rises under the name and the crest curls beside it. The wave must
never pass behind the name. On phones the wave sits below the buttons and is
cropped to show the crest, the peak and the sun or moon.

**How it is built.**

- A pure function returns the SVG markup. It runs on the server. The SVG is
  inlined in the HTML. No client JavaScript, no image request.
- Line spacing grows toward the top of each silhouette (about 3.4px at the
  waterline to 8.5px at the crest), so the wave is darker low down.
- Lines are 1px with `vector-effect: non-scaling-stroke`. Each silhouette has
  a 1.25px outline on its top edge.
- Colours come from the `wave` and `sunmoon` tokens, so the mode switch needs
  no re-render. Sun and moon are both in the markup; CSS shows one.
- Shapes extend to x=2400 in a 300-unit-tall viewBox, anchored bottom-left
  (`xMinYMax slice`), so wide screens show more calm sea, not a bigger wave.
- It is decorative: `aria-hidden="true"`.

The exact paths, hatch function, spray and star positions are in the
reference HTML (`MAIN_TOP`, `FAR`, `NEAR`, `LAYERS`, `SPRAY`, `STARS`). Port
them as they are, then tune by eye.

---

## Pages

### Home (`/`)

Top to bottom:

1. Nav.
2. Hero: mono label (current role and location), the name in display size,
   the wave.
3. Lede: one sentence.
4. Actions: "Get contact card" (primary), "Book a call" (secondary), then
   LinkedIn and GitHub as text links.
5. About: the summary and interests paragraphs as plain text in the reading
   column. No card.
6. Route rows: Experience, Resume, Nalu.
7. Footer.

On a 390x664 phone, the first screen holds the label, name, lede and both
buttons. The wave starts below them.

Removed from home: the glass About and "Looking to Hire?" panels (their
content becomes the about text and the Resume route row), the Nalu product
chip (becomes a route row), the contact strip (location moves to the label,
the links move beside the buttons).

### Experience (`/resume/view`)

- H1, then the search field, then the tag filter and the ledger.
- Tag filter. From 1024px it is a left column: one tag per line with its
  count in mono. Below 1024px it collapses behind a secondary "Filter" key
  that shows the number of active filters and expands in place. Counts stay.
  "Clear" appears only when a filter is active.
- Each company: the company header (name, dates, place), then one mono line
  per position (role and dates), then the company description if present,
  then its bullet rows.
- Bullets keep today's order: flattened across positions, highest priority
  first. Priority stars are removed; the order still reflects priority.
- Shows "n of m shown" when a filter or search is active.

### Resume (`/resume`)

- H1 "Resume" and a one-sentence lede. The centred name and location go.
- The four stat tiles (years, companies, achievements, view all) go. A text
  link to Experience replaces "view all".
- One sheet, top to bottom:
  1. Segmented control: "Role profile" or "Job description". Role profile is
     the default because it is the one-tap path. This replaces today's two
     side-by-side panels, so the mode becomes explicit state instead of
     being inferred from whether the job description has text.
  2. The fields for the chosen path. Role profile: the role select. Job
     description: the textarea, then the AI model select with its
     availability notes, as today.
  3. Optional email and LinkedIn fields, with the existing friendly line as
     their hint. These feed the download log and stay.
  4. One primary "Download PDF" key.
- Progress and Turnstile appear in a modal, as now.
- "What is Resumate?" stays, as plain text in the reading column below the
  sheet. No card, no icon.

### Videos (`/videos`)

- H1, then each video as a figure with a caption below.
- The YouTube player is a facade: a poster image and a play key. The iframe
  loads on click.

### Found (`/found`)

- Keeps its content, structure and two-tap flow.
- **Open question for Ollie** (see below): how far it adopts Proof. The
  recommended answer is written here. The page is a luggage tag for a
  stranger who found something, so it keeps its own object character: the
  tag sheet with its eyelet. It adopts the system tokens (the `--found-*`
  values are already Lotus and Wave), Ledger for the heading and numerals,
  key buttons in place of pills, and a 3px corner. The pink dot goes. The
  italic signature becomes Ledger roman, so Newsreader is no longer loaded.
- It stays `noindex`. Lighthouse SEO is not asserted on this route.

### Favicon

- `app/icon.tsx` renders the seal.

---

## Performance

### Design choices that make it fast

- **Server components by default.** `app/page.tsx` stops being a client
  component. Client code is limited to: the contact card flow, the day/night
  toggle, the nav's active-link state, the explorer, and the download flow.
- **Resume data stays off the client** except where the explorer needs it.
  Today the home page ships the whole JSON in its bundle.
- **The hero costs nothing at runtime.** Inline static SVG, no JavaScript,
  no animation.
- **Cheap paint.** No `backdrop-filter`, no fixed gradient background, no
  blurred shadows.
- **Fonts.** Ledger and Geist are preloaded. JetBrains Mono is not preloaded
  and swaps in. `next/font` fallback metrics prevent layout shift.
- **Third parties load late.** PostHog initialises after the page is idle.
  Turnstile loads when a modal opens. YouTube loads on click. WASM loads when
  the reader starts a download.

### Budgets

Lighthouse, mobile emulation, production build (`next build` then
`next start`), template resume data, median of three runs.

| Metric         | `/`, `/found`, `/videos`, `/resume` | `/resume/view` |
| -------------- | ----------------------------------- | -------------- |
| Performance    | ≥ 95                                | ≥ 90           |
| Accessibility  | 100                                 | 100            |
| Best Practices | ≥ 95                                | ≥ 95           |
| SEO            | 100                                 | 100            |
| LCP            | ≤ 2.0s                              | ≤ 2.5s         |
| CLS            | ≤ 0.02                              | ≤ 0.02         |
| TBT            | ≤ 150ms                             | ≤ 250ms        |

Byte budgets are set after the baseline is measured (see Phases). The aim for
home is under 200KB transferred, and every page must beat its baseline.

### Tooling

- **Lighthouse CI** (`@lhci/cli`) with assertions for the table above. Run as
  `just lighthouse` and as a CI job. A failed budget fails the build.
- **Playwright** (`@playwright/test`, already a dev dependency) in an `e2e/`
  directory, run as `just e2e` and as a CI job. Not in pre-commit: the hook
  has a 70 second limit.
- Both run against a production build with Cloudflare's always-pass
  Turnstile keys, as `just visual` does.
- Both use a new synthetic resume fixture, not the one-bullet template: about
  6 companies (some with several positions), 120 bullets, 20 tags, and the
  optional fields set (`tagline`, `calendar`, `interests`, links). It is
  fictional and safe for a public repo. Baseline and budgets are measured on
  it.

### Playwright coverage

- Every route renders at 390px and 1280px with no console errors and no
  horizontal scroll.
- Day/night: follows the system setting, the toggle switches it, the choice
  persists across reload, and there is no flash of the wrong mode.
- Home: the first phone screen contains the name and the primary button.
  The wave does not overlap the name at 390, 768, 1280 and 1920px.
- Contact card: open, verify, download, with the API stubbed.
- Explorer: search narrows results, a tag filters, clearing restores.
- Resume: the role-profile path downloads a PDF. The job-description path
  shows each progress stage, with the API stubbed.
- Found: the states already in `scripts/visual/scenarios.mjs`.
- Videos: the iframe is absent until play is pressed.
- Accessibility: `@axe-core/playwright` reports no violations on every route,
  in both modes. Keyboard focus is visible on every interactive element.

Component and logic changes also get Vitest tests first, as the repo's TDD
rule requires. `just visual` remains the tool for judging layout by eye.

---

## Phases

1. **Harness.** The synthetic fixture, the Playwright suite and Lighthouse
   CI against today's site. Record the baseline. No visual change. Merges to
   `main`. In this phase CI fails only on a regression from the recorded
   baseline, and known failures (for example axe violations in the glass
   UI) are listed, not fixed. The budget table and the axe-clean rule become
   hard gates when the overhaul branch merges.
2. **Foundations.** Tokens, fonts, Seal, Button, Link, Field, Tag, Sheet,
   Modal, Nav, Footer, toggle, favicon.
3. **Home.** Server component, wave, new layout.
4. **Experience.**
5. **Resume.**
6. **Videos and Found.**
7. **Cleanup.** Delete the removed components and CSS. Update `app/CLAUDE.md`
   and `docs/` where they describe the old system. Tighten budgets.

Phases 2 to 7 land on `og/design-system-overhaul` and merge to `main`
together, so production never shows a half-converted site.

---

## Calls made by the designer (not yet confirmed by Ollie)

1. Priority stars are removed, not restyled. Priority is an internal
   selection weight and a reader cannot interpret it.
2. The Nalu chip and the "Looking to Hire?" panel become route rows.
3. Nav links are text. The icons go. "Home" goes too: the seal links home.
4. The far peak (Fuji) and the spray dots are in the wave.
5. Night wave lines are gold (boatYellow2). Blue stays the action colour.
6. `/videos` uses a click-to-load facade. This changes behaviour slightly.
7. Phases 2 to 7 merge to `main` together.
8. No pixel-snapshot assertions in Playwright. They flake across machines.
9. Budget numbers in the table above.
10. Button label "Book in my Cal" becomes "Book a call".
11. The home label is the most recent role and the location, from the data.
    The lede is `personal.tagline`.
12. `/resume` loses its stat tiles and centred name header.
13. `/resume` uses a segmented control, defaulting to role profile, in place
    of the two side-by-side panels.
14. The tag filter collapses behind a "Filter" key below 1024px.
15. Tests and Lighthouse run on a new synthetic fixture.
16. `/found` keeps its luggage-tag sheet and eyelet, and adopts tokens,
    Ledger and key buttons. This is the open question below.

## Open question for Ollie

`/found` was built recently and has its own character: a rounded luggage tag
with an eyelet, pill buttons, Newsreader with an italic signature. Proof says
square sheets, keys, Ledger, and no decoration beyond the wave and the seal.
The recommendation is in the Found section above: keep the tag and eyelet,
change everything else to the system. The alternatives are to leave `/found`
exactly as it is, or to make it a plain Proof page with no tag.

## Left to the builder

- File layout for tokens (`@theme` in `globals.css` or a separate file).
- Tailwind utility names for the tokens.
- How tag hues are assigned (any stable mapping of tag to one of six).
- Exact breakpoints between the phone and desktop wave crops.
- Fine tuning of the wave by eye, within the composition rules above.
- How PostHog init is deferred.
- Whether the PDF e2e test uses the real WASM or a stub.
