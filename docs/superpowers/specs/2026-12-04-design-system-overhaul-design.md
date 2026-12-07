# Design: "Proof" design system and full visual overhaul

**Date:** 2026-12-04
**Branch:** `og/design-system-overhaul`
**Status:** Approved by Ollie on 2026-12-04 ("Let's go for it. Everywhere.")
**Visual reference:** [`2026-12-04-design-system-overhaul-reference.html`](./2026-12-04-design-system-overhaul-reference.html)
(open it in a browser; it holds the component CSS and a working prototype of
the layer lines)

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
   do something. The only decoration is the layer lines and the seal.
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
- Lines that hide, for more than a moment, anything the reader needs to read.

---

## Approaches considered

| Approach                  | What it is                                                        | Verdict                                                                           |
| ------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Proof** (chosen)        | Paper and ink from Kanagawa, serif display, one blue, layer lines | Chosen by Ollie. It borrows launch-page restraint and is specific to him.         |
| OpenAI-style monochrome   | One sans, pills, grey scale, colour only in charts                | Clean, but it could be anyone's site. Loses Kanagawa.                             |
| Anthropic-style editorial | Serif body text on warm paper, article layout throughout          | Reads well as an article. The explorer and compile pages are tools, not articles. |

---

## Decisions made by Ollie

| Decision     | Choice                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direction    | Proof                                                                                                                                                               |
| Display face | Ledger                                                                                                                                                              |
| Layer lines  | Lines run down every page, from the foot of the hero to the bottom. Above them is empty "sky". Simple left-to-right curves, more active on the left.                |
| Kanagawa     | A mood, never a picture. No curling wave, no Fuji, no sun or moon. "Surfing, not a storm."                                                                          |
| Line style   | Drawn by hand: pencil, or a wood print. One rule draws every line on the page.                                                                                      |
| Coverage     | The water does what it wants over the cards. No line is changed for a card. Going over the bottom of a button is wanted.                                            |
| Current page | The current page in the nav is marked with a hand-drawn line.                                                                                                       |
| Links        | Not blue underlined text. Restyled so they sit well everywhere, by day and by night.                                                                                |
| Depth        | The page is stacked paper. Every block is a bordered card that stands in the lines. The lines below pass in front of its foot. Scrolling shows a little more of it. |
| Placement    | Cards sit at different places across the page, almost at random, like the boats in the print.                                                                       |
| Motion       | The lines move together as one slow wave. Tastefully subtle. Nothing is made unreadable.                                                                            |
| Modes        | Day and night, felt subtly. The gold-on-black Kanagawa print is the reference for night.                                                                            |
| Density      | Fewer elements. Each inclusion must have a purpose.                                                                                                                 |
| Figures      | Headline statistics are out unless they make perfect sense to the reader. They are out for now.                                                                     |
| Performance  | As fast as we can make it, tested with Playwright and Lighthouse.                                                                                                   |

---

## Foundations

### Colour tokens

Day is the default look. Night applies under `:root.dark`, which keeps the
current `ThemeContext` and Tailwind `dark:` mechanism.

| Token       | Day       | Night     | Kanagawa source (day / night)    | Use                               |
| ----------- | --------- | --------- | -------------------------------- | --------------------------------- |
| `paper`     | `#F4F0E4` | `#16161D` | lotusWhite, lightened / sumiInk0 | Page background                   |
| `sheet`     | `#FBF8EF` | `#1F1F28` | lighter paper / sumiInk3         | Cards, fields, modals             |
| `well`      | `#EAE5D5` | `#101015` | darker paper / darker ink        | Quiet-button hover, pressed tags  |
| `ink`       | `#1F1F28` | `#DCD7BA` | sumiInk3 / fujiWhite             | Text                              |
| `ink-2`     | `#545464` | `#B1AC95` | lotusInk1 / fujiWhite, dimmed    | Secondary text                    |
| `ink-3`     | `#6B685C` | `#8D8976` | lotusGray2 / fujiGray, lifted    | Labels, placeholders              |
| `rule`      | ink 14%   | ink 14%   |                                  | Hairlines                         |
| `rule-2`    | ink 42%   | ink 42%   |                                  | Field borders, key edges          |
| `blue`      | `#4D699B` | `#7E9CD8` | lotusBlue4 / crystalBlue         | Focus, selection. Nothing else    |
| `blue-wash` | `#C7D7E0` | `#223249` | lotusBlue1 / waveBlue1           | Selected tag fill, text selection |
| `seal`      | `#C84053` | `#E46876` | lotusRed / waveRed               | The monogram only                 |
| `red`       | `#B5384A` | `#E46876` | lotusRed, darkened / waveRed     | Error text and borders only       |
| `orange`    | `#CC6D00` | `#FFA066` | lotusOrange / surimiOrange       | Warning marks. Never text         |
| `wave`      | `#4D699B` | `#C0A36E` | lotusBlue4 / boatYellow2         | Everything drawn by hand          |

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
- By day, `orange` is 3.2:1 on paper and 3.4:1 on sheet. That passes the 3:1
  rule for marks and fails the 4.5:1 rule for text. So a warning (retry, rate
  limit) is `ink` text with an orange mark beside it or an orange edge.

Rules for colour:

- Blue marks focus and what is selected. Do not use it for decoration.
- The `wave` colour is for marks drawn by hand: the layer lines, link
  underlines and the current-page mark. Blue by day, gold by night.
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
- Two corner radii. `0` for cards, rows and modals. `3px` for anything you
  press or type into (buttons, fields, tags, checkboxes). The seal is 2px.
- No shadows, with one exception: a modal gets a single soft shadow so it
  reads as above the page.
- Every block below the hero is a card (see Layer lines). Inside a card,
  hairlines (`rule`) separate rows. Cards do not nest.

### Motion

- State changes: 150ms ease-out on colour.
- Key press: 60ms on transform and edge.
- Progress lines fill as stages complete.
- The layer lines move as one slow wave, and settle as they scroll into
  view (see Layer lines). Nothing else animates on load or on scroll.
- `prefers-reduced-motion` removes the key travel and the fill animation,
  and holds the lines still.

---

## Components

The reference HTML has working CSS for each. Build them as the repo already
does: CVA variants, `cn()`, TSDoc with `@example`.

| Component         | Purpose                                 | Spec                                                                                                                                                                                                                                                                              |
| ----------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seal              | Identity. Links home. Also the favicon. | 28px square, `seal` fill, initials in Ledger 14px. Replaces `Monogram`.                                                                                                                                                                                                           |
| Button            | Actions                                 | Variants: `primary` (ink fill), `secondary` (sheet fill, `rule-2` border), `quiet` (no fill). Sizes: `md` 40px, `lg` 48px. A 2px bottom edge; on press the button moves down 2px and the edge closes. Focus: 2px blue outline, 3px offset. One primary per view. Phones use `lg`. |
| Link              | Navigation in text                      | Ink text, Geist 500, with a hand-drawn underline in `wave`. Hover: the underline turns to ink. External links get a mono `↗`. Same in text, in cards and beside buttons.                                                                                                          |
| Field             | Input, select, textarea                 | 40px tall, 3px radius, `rule-2` border, `sheet` fill, mono label above. Focus: blue border and 2px blue outline. Error: `red` border and a `red` hint below.                                                                                                                      |
| Checkbox          | Binary options                          | 16px, 3px radius. Checked: blue fill.                                                                                                                                                                                                                                             |
| Segmented control | Pick one of two or three                | Cells share a hairline. Selected cell is ink fill.                                                                                                                                                                                                                                |
| Tag               | Label a bullet, filter the explorer     | 24px tall, mono 11.5px, 6px colour tick, `rule` border, no fill. Active filter: wash fill and tone border. Replaces `Badge` and the 20-colour system.                                                                                                                             |
| Card              | Hold one block of content               | `sheet` fill, `rule` border, square. Padding 24px (16px on phones), 18px at the bottom. One variant. Takes a width and a placement (see Layer lines). Replaces `GlassPanel`.                                                                                                      |
| Modal             | Turnstile and download flows            | A card on an ink 40% overlay. No blur.                                                                                                                                                                                                                                            |
| Nav               | Site navigation                         | 52px strip, `paper` fill, hairline below. Seal, name (hidden on phones), mono text links, day/night toggle. The current page has a hand-drawn underline in `wave`. No icons for links.                                                                                            |
| Route row         | Home page links to the main sections    | Serif title, one line of sans description, arrow. Rows share hairlines, inside one card.                                                                                                                                                                                          |
| Company header    | Start of a company in the explorer      | Serif H2, mono role, dot leader, mono dates and place. 1px ink rule below.                                                                                                                                                                                                        |
| Bullet row        | One achievement                         | Two columns from 640px: tags (132px) and text. Stacked on phones, text first. Hairline between rows. Replaces `BulletCard`.                                                                                                                                                       |
| Progress          | Show the stage of a download            | One short line per real stage, stacked bottom-up, filling blue as stages complete, beside the current stage label and "step n of m". Replaces the icon step list.                                                                                                                 |
| Footer            | Company details                         | One line, 11.5px, `ink-3`, in the last card on the page. Text unchanged.                                                                                                                                                                                                          |
| Day/night toggle  | Switch mode                             | Quiet icon button. Sun by day, moon by night. `aria-label` "Switch to night" / "Switch to day".                                                                                                                                                                                   |

Removed: `GlassPanel`, `IconBadge`, `Monogram`, the glass `Button` layers,
`.glass*` utilities, the body gradient blobs, the 20 `--tag-*` colours, the
`--accent-*` tokens, the `--found-*` tokens, and priority stars.

---

## Layer lines

The one illustration on the site. It is on every page.

**What it is.** Thin lines run left to right across the page, one below the
other, like the layers of a 3D print or the lines of a wood engraving. They
are livelier on the left and calm on the right, as in the Great Wave. That is
all we take from the print. There is no curling wave, no Fuji, no sun and no
moon.

**Sky.** The top of each page is empty paper: the nav, the label and the
title. The water begins under the title and runs to the bottom of the page.
Its top edge is highest on the left, where a crest covers the foot of the
title, and falls away to the right, as the top of the wave does in the print.

**Day and night.** By day the lines are Prussian blue on paper. By night they
are old gold on ink, like the gold-on-black print. The geometry is the same.
This is how the two modes feel like day and night without a picture of either.

### Cards stand in the lines

The page is a stack of paper. Each block of content is a card. A card sits in
front of the lines behind it. The lines that start below it pass in front of
its foot. So every card stands in the water, and the page has depth while
staying flat.

- **Every block below the sky is a card:** `sheet` fill, `rule` border,
  square. A block with no border reads as a hole cut in the lines, so there
  are none.
- **The water does what it wants over a card.** The lines are one field for
  the whole page. It does not know where the cards are. No line is flattened,
  moved or made heavier for a card. An earlier prototype held one line
  straight along each card's foot, and Ollie rejected it.
- **A card only chooses its depth in the stack.** Take the lines in order
  down the page. A line passes in front of a card if a crest of 0.3 times
  its full height, at the card's left edge, would cover no more than the
  card's limit. Every other line passes behind the card. The limit is 10px of
  a button or field and 5px of a line of text.
- **What this gives.** Most of the time the water sits at or just under the
  card's lowest element, and the card's bottom edge dips in and out. A tall
  crest covers more for a few seconds. Measured on the prototype at three
  widths, over 50 minutes of motion: half the time the water is between 21px
  under and 8px over the lowest element; nine tenths of the time no more
  than 17px is covered; the most ever covered is 27px. Cards differ, because
  the lines fall where they fall.
- **0.3 is the depth dial.** At 1 no crest ever passes the limit, and the
  cards float almost clear of the water. At 0 the water is free and covers
  up to 47px. Ollie set it by eye: 0.45 was a little too shy.
- **A tall crest is held back (added 7 December 2026).** The numbers above
  were measured at three widths. On the built site the first card on a page
  sits near the title, where the lines are tallest, and at widths between a
  phone and a laptop it sits at the left edge, where the water stands
  highest. There seven tenths of a crest is 50px: at 533px wide the home
  page's contact buttons were covered by more than 20px a third of the time.
  So a line also passes behind a card if its full crest would cover more
  than 24px past the card's limit (`WASH` in `lib/layer-lines/field.ts`).
  The first line in front of a card then covers at most 28px of a button and
  23px of text, close to the 27px measured on the prototype. Crests under
  34px tall are placed as before. The reference page does not have this rule.
- **With reduced motion the dial is 1.** Nothing moves, so nothing would
  uncover the card. No content is covered beyond the limit in the still
  frame. This is a hard rule and it is tested.
- **Clicks pass through the water.** The canvases take no pointer events. A
  button, link or field under a crest is clicked, hovered and touched as if
  the water were not there, over its whole box.
- **Keyboard focus lifts a card out of the water.** While something on a
  card has visible focus, the card is in front of every line
  (`.card:has(:focus-visible) { z-index: 1 }`). So the focus ring is never
  hidden.
- **The title stands in the water.** The first line rests about 22px under
  the title. The same dial applies to the title, set to 0.5: its first lines
  are held back only half as much as a full guarantee would need. Half the
  time the water covers the descender and the feet of the nearest letters,
  about 20px. One tenth of the time it covers more than 55px somewhere along
  the name, which is half the height of the letters. The most is about 85px,
  at the left end. On a phone these are about a third less. Ollie asked for this: "let the waves do their thing". The
  name is also in the nav, always clear. With reduced motion the dial is 1
  and the cover is at most 34px.
- **Cards do not nest.** Fields, buttons and rows sit straight on the card.
- Cards are 48 to 64px apart, so lines show between them.

### Placement

Cards are not stacked down one edge. Each sits at its own place across the
page, like the boats in the print.

- Each card has a width, set by its content (never wider than the 680px
  reading column, except the explorer's company cards), and a placement from
  0 (left of the page grid) to 1 (right).
- Placements are chosen by hand for each page and fixed in the code. They are
  not random at run time, so the page is the same on every load.
- Two neighbours never share a placement. Avoid a regular left-right zigzag.
- The title stays top-left on every page.
- Below 768px, cards take the full width and placement is ignored.

### One rule for every line

Every line comes from the same function of its place on the page. The
reference prototype has the working code (`layout()` and `draw()`); port it,
then tune by eye.

- **Energy.** A single curve sets how lively a line is. The first line is
  the wildest. Energy halves about every 145px down the page and never
  reaches zero. It sets a line's height (22px when calm, about 64px at the
  top), the spacing to the next line (25px when calm, 9px at the top) and its
  weight.
- **Tall on the left.** Heights scale down from left to right, to about a
  quarter at the right edge, with an extra rise at the left edge itself. The
  tall part reaches past the middle of the page. So even the calm lines far
  down the page are alive on the left.
- **Lower on a narrow page.** The swells get shorter as the page gets
  narrower, so they must stand lower too, or their faces turn into cliffs.
  Below 720px wide, every height is multiplied by (width / 720) to the power
  0.75. That is 0.63 at 390px.
- **It moves like water.** The moving part of a line is three trains of
  swell laid on top of each other. Each has sharp crests and round troughs.
  Each has its own length (about 0.8, 0.4 and 0.2 of the page width), its own
  speed, and its own slant down the page, so the trains cross and build like
  a sea. Their weights are 0.6, 0.28 and 0.17.
- **Crests and troughs.** A line swings both ways about its rest. A crest
  stands a full height above it. A trough falls about half a height below it.
  Near the top about a quarter of a line's height always stands, so the left
  side stays the high side while the rest storms. Lines may cross: the lower
  sheet then hides the line behind it, as one wave hides the next.
- **Angriest at the top.** Near the top the crest of the longest swell leans
  forward: its leading face, on the right, is the steep one. This fades with
  depth.
- **The storm is on the left.** The shortest swell is 1.6 times as strong at
  the left edge as on the right, on every line. The water also stands half
  as tall again at the left edge.
- **The hand.** Each line is a single line of ink, like the key lines of a
  Hokusai print. It is drawn as a run of strokes 150 to 480px long. Strokes
  meet end to end or leave a small gap. They never double up into a sketch.
  A stroke has four marks of the hand:
  - It starts thin, swells, and ends in a long tail.
  - Its weight changes with pressure along its length. Pressure is also
    heavier on the left of the page and on crests.
  - Its two edges are rough, each in its own way.
  - About three strokes in ten run dry: from about halfway, the ink splits
    into three streaks that thin and stop at different points.
- **The marks belong to the line.** They are shape, measured from the line's
  own course, so they rise and fall with it. This is what brush engines call
  moving grain. Nothing is laid over the lines as a fixed texture: an
  earlier prototype did that, and it read as a filter.
- **The sea rises from the foot of the name.** This is the one place the
  field is shaped by content, and it is where the field starts. The first
  lines are held back a little, by the title's dial above. The hold lets go
  within about 25px.

### Motion

- **Travel.** All three swells move slowly to the right. A full cycle takes
  about 50, 32 and 21 seconds, longest swell slowest. The lines rise and fall
  together. They do not slide.
- **Settle.** A line sits up to 6px high as it enters the bottom of the
  screen and sinks to rest by the time it is 60% of the way up. So as the
  reader scrolls, a little more of each card comes into view.
- **Reduced motion.** No travel and no settle. One still frame.
- The speeds and heights above are the prototype's values at its "full"
  setting. They are starting points.

### Other marks drawn by hand

- **Link underline and current-page mark.** One stroke each, in the same
  hand as the lines: it starts thin, swells, wanders and tails off, and rises
  slightly to the right. The reference has the generator (`handStroke()`).
- They are static SVG, made at build time and used as a CSS mask, so the
  colour comes from the `wave` token. No JavaScript. A handful of stroke
  shapes is enough; links cycle through them.
- The current-page mark is still. When the page changes it is drawn in once,
  left to right, in 280ms. Reduced motion shows it at once.
- A link that wraps onto two lines needs an underline on each line. The
  builder chooses how (see Left to the builder).

### How it is built

- **A small client script draws the lines on canvas.** No library. Target:
  3KB gzipped or less. The line maths is a pure module with unit tests.
- **In Next.js it is one client component, mounted once in the root
  layout.** It renders nothing. It finds the canvases, measures the cards and
  runs the loop outside React, so no frame causes a render. Pages and cards
  stay server components: a card renders an empty `<canvas>` and data
  attributes, nothing more. The component lays out again when the route
  changes and when a card changes size.
- **The brush is a small pool of stroke outlines**, worked out once per page
  width: 15 long runs, sampled every 2.5px. A line picks a run and a starting
  point in it. Memory does not grow with the length of the page.
- **Each frame only bends the outlines.** The wave is worked out every 12px
  (every 6px below 720px wide, where 12px steps show as corners)
  along a line. Each outline point then rides the wave and is scaled by the
  pressure at that point. One fill for the paper below a line, one fill for
  its ink.
- **Rejected: painting strokes as images and bending the images.** It looks
  the same and cost seven times more in the same test (21ms a frame at
  1422px wide).
- **Canvases sit in the document flow**, behind their cards, so the lines
  scroll with the page with no lag. A canvas fixed to the screen and
  redrawn on scroll would trail the content by a frame.
- **Memory is bounded.** No canvas is taller than about one screen. Canvases
  far from the screen are released. The explorer page is long; its cost must
  not grow with its length.
- **Only what is on screen is drawn.** The loop runs at 30 frames a second at
  most. It stops when the tab is hidden.
- **It starts after first paint.** Before the script runs, and with
  JavaScript off, the page is paper and bordered cards. Nothing is missing.
  The lines then fade in over about 600ms. They cause no layout shift, and
  they are not the largest paint.
- Colours come from the `wave` and `paper` tokens. A mode switch redraws.
- The canvases are decorative: `aria-hidden="true"`, `pointer-events: none`.

Measured on the prototype (headless Chromium on the dev machine, script time
only, device pixel ratio 1): 0.5ms a frame at 372px wide and 1.8ms a frame at
1422px wide (median of 300 frames; the worst frame took 2.4ms). The first
frame, which builds the brush, took 7 and 13ms in an earlier round.
Production must be re-measured on
the Lighthouse mobile profile; see Budgets.

---

## Pages

Every page has the same frame: the nav and the title in the sky, then cards
in the lines, then the footer card.

### Home (`/`)

Top to bottom:

1. Sky: nav, mono label (current role and location), the name in display
   size.
2. The swell: a gap where the lines are at their liveliest. About 104px on
   desktop, about 96px on phones. The first line rests 22px under the name
   on desktop; on phones this distance and the wave height scale down
   together.
3. Card, placed to the right, so the swell shows beside it on the left: the
   lede (one sentence), then the actions: "Get contact card"
   (primary), "Book a call" (secondary), then LinkedIn and GitHub as text
   links.
4. Card: the summary and interests paragraphs.
5. Card: route rows for Experience, Resume and Nalu.
6. Footer card.

On a 390x664 phone, the first screen holds the label, the name, the swell,
the lede and both buttons.

Removed from home: the glass About and "Looking to Hire?" panels (their
content becomes the about card and the Resume route row), the Nalu product
chip (becomes a route row), the contact strip (location moves to the label,
the links move beside the buttons).

### Experience (`/resume/view`)

- Sky: H1, then the search field.
- Tag filter: one card. From 1024px it is a left column: one tag per line
  with its count in mono. It keeps its place, because the reader returns to
  it. Below 1024px it collapses behind a secondary "Filter" key that shows
  the number of active filters and expands in place. Counts stay. "Clear"
  appears only when a filter is active.
- Each company is one card: the company header (name, dates, place), then
  one mono line per position (role and dates), then the company description
  if present, then its bullet rows. Company cards shift a little from one to
  the next within the main column.
- Bullets keep today's order: flattened across positions, highest priority
  first. Priority stars are removed; the order still reflects priority.
- Shows "n of m shown" when a filter or search is active.

### Resume (`/resume`)

- Sky: H1 "Resume" and a one-sentence lede. The centred name and location
  go.
- The four stat tiles (years, companies, achievements, view all) go. A text
  link to Experience replaces "view all".
- One card, top to bottom:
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
- "What is Resumate?" stays, as text in a second card. No icon.

### Videos (`/videos`)

- Sky: H1. Then each video is a card: the player, with a caption below.
- The YouTube player is a facade: a poster image and a play key. The iframe
  loads on click.

### Found (`/found`)

- Keeps its content, structure and two-tap flow.
- **Decided by Ollie:** it adopts Proof, and keeps one thing of its own.
  The page is a luggage tag for a stranger who found something, so it keeps
  its object character: the tag with its eyelet. The tag is the one card on the page, and it stands in
  the lines like any other. It adopts the system tokens (the `--found-*`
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
- **The layer lines stay out of the way.** One small script, started after
  first paint. It draws only what is on screen, at 30 frames a second at
  most. The page is complete without it.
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

The layer lines have their own budgets, on the same mobile profile (4x CPU
slowdown): 4ms or less of script time a frame, no task over 50ms while
scrolling, and a script of 3KB gzipped or less.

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
- Nav: the current page, and only that page, carries the drawn mark and
  `aria-current="page"`.
- Day/night: follows the system setting, the toggle switches it, the choice
  persists across reload, and there is no flash of the wrong mode.
- Home: the first phone screen contains the name and the primary button.
- Layer lines, on every route at 390, 768, 1280 and 1920px: the canvases
  have ink after load; the sky above the title's foot has none; scrolling the whole page for
  three seconds produces no task over 50ms.
- Layer lines and input: with the lines frozen at a moment when a crest
  covers part of a button, a click on the covered part still activates it.
  Tabbing to that button shows its whole focus ring.
- Reduced motion: two captures of the lines, half a second apart, are
  identical.
- JavaScript off: every route still shows all its content.
- Contact card: open, verify, download, with the API stubbed.
- Explorer: search narrows results, a tag filters, clearing restores.
- Resume: the role-profile path downloads a PDF. The job-description path
  shows each progress stage, with the API stubbed.
- Found: the states already in `scripts/visual/scenarios.mjs`.
- Videos: the iframe is absent until play is pressed.
- Accessibility: `@axe-core/playwright` reports no violations on every route,
  in both modes. Keyboard focus is visible on every interactive element.

Component and logic changes also get Vitest tests first, as the repo's TDD
rule requires. The line maths gets two property tests. One: for any page layout, a line's
shape is the same whether or not cards are present. Two: with reduced
motion, for any page layout and scroll position, no line covers more of a
card's lowest element than the limits in Layer lines. `just visual` remains the tool for judging layout by eye.

---

## Phases

1. **Harness.** The synthetic fixture, the Playwright suite and Lighthouse
   CI against today's site. Record the baseline. No visual change. Merges to
   `main`. In this phase CI fails only on a regression from the recorded
   baseline, and known failures (for example axe violations in the glass
   UI) are listed, not fixed. The budget table and the axe-clean rule become
   hard gates when the overhaul branch merges.
2. **Foundations.** Tokens, fonts, Seal, Button, Link, Field, Tag, Card,
   Modal, Nav, Footer, toggle, favicon.
3. **Layer lines and Home.** Start with the lines on a long test page, and
   measure them against their budgets before building further. Then home as
   a server component with the new layout.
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
4. The layer lines are drawn by a small canvas script, not static SVG. A
   moving wave needs it. The cost is measured and budgeted above.
5. Night lines are gold (boatYellow2). Blue stays the action colour.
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
16. `/found` keeps its luggage tag and eyelet, and adopts tokens, Ledger
    and key buttons. This is the open question below.
17. The layer lines are on every page, with the same rule. The swell is
    always under the title.
18. Card placements are fixed by hand per page, not random at run time.
    Below 768px cards are full width.
19. On Experience the filter card keeps its place and company cards shift
    only a little. It is a tool, and the reader scans down it.
20. With reduced motion the lines are still. With JavaScript off there are
    no lines, only paper and cards.
21. The lines fade in after first paint. This is the one thing that
    animates on load.
22. The loop is capped at 30 frames a second, to spare phone batteries.
23. Links are ink with a drawn underline in the line colour. Blue is now
    only for focus and selection.
24. The current-page mark does not move. It is drawn in once when the page
    changes.
25. Cards sit at depth 0.3 in the water, the title at 0.5, and both at 1
    with reduced motion. Text has a lower limit than buttons. See Layer lines.
26. The scroll lift is 6px. It was 22px in an earlier prototype. A larger
    lift would cover text as a card enters the screen.

## Left to the builder

- File layout for tokens (`@theme` in `globals.css` or a separate file).
- Tailwind utility names for the tokens.
- How tag hues are assigned (any stable mapping of tag to one of six).
- How canvases are split and released to keep memory bounded.
- Whether drawing moves to a worker (`OffscreenCanvas`). Start on the main
  thread; move only if the frame budget fails.
- How cards tell the line script where they are, and where the ink of
  their lowest element ends.
- How a drawn underline follows a link that wraps.
- The height of the swell gap between phone and desktop.
- Fine tuning of the lines by eye, within the rules above.
- How PostHog init is deferred.
- Whether the PDF e2e test uses the real WASM or a stub.
