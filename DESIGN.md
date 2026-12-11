# Machinery Learning design guide

The rules every page and component follows. `node scripts/check-design.mjs` enforces the mechanical ones and runs in CI; the rest are for review.

All tokens live at the top of `src/styles/global.css`. **Never write a raw size, gap or radius.** If no token fits, the design is wrong, not the token list. Changing a token is a design decision and needs a reason in the commit message.

## Character

**A plainly set guide.** Calm, precise, a little playful in the demos. One text face, hairline rules, nearly square corners, numbered figures, and a few flat colours that always mean the same thing. Every fact carries a date stamp showing when it was last checked. The page background is plain: no grid, no texture, no pattern.

No gradients, no drop shadows except the tooltip, no decorative motion, no photos of people. A graphic either explains something (a figure or demo in the text) or hints at one idea (a header hint). Nothing is there only to fill space.

## Type

Two families, both open-source and self-hosted. **Instrument Sans** sets everything that is read or clicked: headings, text, labels, navigation, buttons, the wordmark. **Martian Mono** is for data only: code, token numbers, model output, date stamps, figure tags and readouts inside demos.

Interface scale:

| Token        | Size          | Use                                                                                                         |
| ------------ | ------------- | ----------------------------------------------------------------------------------------------------------- |
| `--fs-label` | 11px          | Mono data labels only (see Labels)                                                                          |
| `--fs-xs`    | 12px          | Code blocks, axis ticks, token IDs, date stamps in running text                                             |
| `--fs-sm`    | 14px          | Captions, meta lines, legends, footers, compact controls, table cells on phones                             |
| `--fs-md`    | 15px          | Secondary text: card descriptions, notes in panels, tables, debate points, UI buttons and navigation        |
| `--fs-base`  | 17px          | Reading text. Body default                                                                                  |
| `--fs-input` | 16px          | Text inputs and selects only (prevents zoom on phones)                                                      |
| `--fs-lg`    | 19px          | Ledes, h3, card and panel titles                                                                            |
| `--fs-xl`    | 22px          | Small display: debate question, quadrant heads                                                              |
| `--fs-2xl`   | 26–32px fluid | h2 outside reading text (part heads on the start page) and the chapter numbers in the start page's contents |
| `--fs-3xl`   | 38–64px fluid | Base h1 size; page heads use the reading scale below                                                        |

Reading scale, for page heads and everything in the text column. Two steps: phones, and from 720px.

| Token        | Phone         | From 720px | Use                                                          |
| ------------ | ------------- | ---------- | ------------------------------------------------------------ |
| `--fs-aside` | 16px          | 18px       | Notes, goals, recap, quiz text, debate points, reading lists |
| `--fs-table` | 16px          | 16px       | Table cells in reading text                                  |
| `--fs-read`  | 18px          | 20px       | Reading text                                                 |
| `--fs-title` | 20px          | 22px       | h3, note and box titles, the lede under a page title         |
| `--fs-h2`    | 26px          | 30px       | h2 in reading text                                           |
| `--fs-h1`    | 34px          | 48px       | The h1 of every page head                                    |
| `--fs-cover` | 36–56px fluid |            | The start page's h1                                          |

The reader's text-size setting scales `--fs-read`, `--fs-aside`, `--fs-table` and `--fs-title` through `--rs` (0.9, 1, 1.12), and `--fs-base`, `--fs-md` and `--fs-lg` as before. Headings stay fixed.

Line height: `--lh-tight` 1.1 for headings, `--lh-snug` 1.35 for UI and compact lists, `--lh-body` 1.6 for interface text, `--lh-read` 1.5 (1.55 from 720px) for reading text. Weights: 400 body, 500 h1/h2 and UI emphasis, 600 h3, component titles, labels and the wordmark. Nothing heavier: the large, light headings are part of the identity.

**Labels** (kickers, table heads, meta lines, box labels) are Instrument Sans, `--fs-sm`, weight 600 (meta lines 400), sentence case, no tracking. Uppercase mono at `--fs-label`, tracked `--ls-label`, is reserved for labels that are data and sit outside running text: date stamps in tables, status badges, figure tags and the stage names inside demos. Never use it for navigation, buttons or body text.

Headings use `text-wrap: balance`; reading text uses `text-wrap: pretty`. Text is set flush left, never justified and never hyphenated. Reading text never exceeds `--w-text` (about 70 characters at 20px, about 43 on a phone); text inside boxes is capped at 34em.

## Space

One scale, 4px base (plus `--hair`, 2px, only for gaps and radii inside dense data graphics such as the 1,000-essay grid): `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-5` 24 · `--sp-6` 32 · `--sp-7` 48 · `--sp-8` 64 · `--sp-9` 96.

| Relationship                                                         | Token                                     |
| -------------------------------------------------------------------- | ----------------------------------------- |
| Inside a control, icon to label                                      | `--sp-2`                                  |
| Between items in a list, chips, buttons in a row                     | `--sp-2`                                  |
| Between parts of a component (title → text, control → output)        | `--sp-3`                                  |
| Panel and card padding                                               | `--pad` (16px on phones, 24px from 720px) |
| Between paragraphs                                                   | `--sp-4`                                  |
| Between a block (demo, note, debate, quiz, table) and its neighbours | `--sp-5`                                  |
| Before an h2 in reading text                                         | `--sp-7`                                  |
| Section padding (`.band`)                                            | `--band` (48–96px fluid)                  |
| Page side gutter                                                     | `--gutter` (16–48px fluid)                |

Components **don't set outer margins**; the container they sit in does (`.prose` flow, `.stack`, grids with `gap`). Inside a demo panel, children are stacked with a `--sp-3` gap: no margins on children.

## Layout

| Token      | Width  | Use                                                                                     |
| ---------- | ------ | --------------------------------------------------------------------------------------- |
| `--w-page` | 1240px | Wide pages: home, radar, glossary, sources. Header, chapter bar and footer              |
| `--w-wide` | 920px  | Chapter column: demos, debates, wide tables                                             |
| `--w-text` | 640px  | Reading text everywhere: chapter prose, notes, about, legal pages. Also the header hint |

Chapters use a centred grid: text runs in the `--w-text` track, and demos, debates and tables break out to `--w-wide`. The header hint stays in the text track, above the kicker. Text-only pages use `.page-text` (the `--w-text` column). Every page starts with `.page-head` (optional kicker, h1, optional lede) with fixed gaps.

Breakpoints, and only these: **600px** (phone: stack everything), **720px** (header and panel padding), **900px** (two-column layouts collapse; the contents list is two columns above it). The reading scale steps up at 720px.

The footer sits at the bottom of the viewport on short pages.

## Shape

Corners are nearly square. Radii: `--r-xs` 2 (bars, badges) · `--r-sm` 2 (buttons, inputs, chips) · `--r-md` 3 (list rows, notes, inner panels) · `--r-lg` 4 (panels, cards, debates) · `--r-pill` only for true circles. Don't round anything else.

Borders: 1px `--line` hairlines by default. 1.5–2px only for selected or accent outlines. Coloured edges (quotes, verdicts, data rows, debate sides) are `--edge` (2px) on one side only. Notes have no coloured edge: a hairline above and below.

Controls: `--ctl` 44px for anything tapped in content (WCAG target size); `--ctl-sm` 36px only for header controls and dense rows inside demos.

## Colour roles

Colours come only from the theme variables, which switch for light and dark. The light ground and surfaces are near-neutral (about 98% lightness, almost no tint): no cream or beige, which together with amber accents reads as the generic AI-product look of 2026, and no pure white, which glares on long reads. Never write a hex value outside `:root`, the share-image template or print styles.

| Role                                                                                                                                                                                                            | Variables                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Ground and surfaces, lowest to highest                                                                                                                                                                          | `--bg`, `--s1`, `--s2` (panels), `--sunk` (inputs, rows inside panels)  |
| Text                                                                                                                                                                                                            | `--ink`, `--mut` (secondary), `--faint` (tertiary, never for body text) |
| Lines                                                                                                                                                                                                           | `--line`                                                                |
| Cyan: links, "fresh", positive, progress                                                                                                                                                                        | `--t` (lines and fills), `--tt` (text)                                  |
| Amber, the signal colour. Solid fill: the one primary action. Outline with a light tint: the selected option. Also the current item and kickers. Focus rings use `--yt`: `--y` is under 3:1 on the light ground | `--y` (fills), `--yt` (text), `--onY` (text on amber)                   |
| Red: risk, attack, error                                                                                                                                                                                        | `--r`, `--rt`                                                           |
| Violet-blue: structure, system, the Engineer path                                                                                                                                                               | `--b`, `--bsoft`                                                        |
| Blocks in header hints and the mark (see Signatures)                                                                                                                                                            | `--b`, `--y`, `--r`, `--hint-n`                                         |

One amber primary action per view. Red means risk, never decoration. Text colour on every fill must pass WCAG AA in both themes; axe runs on every page in both themes.

The book uses the light tokens on white paper: `--ink` and `--mut` for text, `--line` for rules, `--y` for amber rules and fills, `--yt` for amber text (part and chapter labels), `--tt` for links and `--faint` for page numbers. Its cover uses the dark tokens, like the share images. `scripts/check-design.mjs` fails if `book/template.tex` or `book/epub.css` uses any other colour.

## Components

- **Panel** (`.panel`): slightly translucent `--s1`, 1px hairline, `--r-lg`, `--pad`. Demos are panels and carry a figure tag.
- **Demo markup**: a demo's fixed content (buttons, every step's panel, tables, bars) is rendered at build time in its `.astro` component. `demos.js` only shows and hides it, and computes what depends on the reader's input. Readers without JavaScript and the printed book then get the content too.
- **Card** (`.card`): same as a panel; whole card is the link; hover changes the border to cyan.
- **Note** (`.note`): no fill, a hairline above and below. An analogy carries the small label "Analogy"; a key point has its title in amber text and a warning in red text. Title in sans 600.
- **Chapter list** (`.journey` of `.toc`): the chapters of a part on the start page, set like a book's contents. No boxes and no graphics: each row has the number in large amber figures, the title, the summary in `--mut` and the minutes, with a hairline above each row and below the list. Two columns above 900px, one below; rows side by side share their top and bottom lines. Only the title is a link, stretched over the row, so the row is one target while screen readers hear a short name ("Part 2, chapter 1: …"); the row shows the focus ring. A finished chapter gets a cyan number and "N min, finished". On phones the summary stops after two lines.
- **Month columns** (`.month` of `.mo`): the start page's "This month in the field", directly after the hero so the monthly update is visible early. Three open columns under a 2px ink rule, one on phones: the section's name as an h3 link, a title in ink, a short text in `--mut`, the date at the foot.
- **Start page hero**: the h1, the lede, the one amber action with its time cost, the edition line linking to the field note's "New in the guide", and the guide at a glance (four parts with chapter counts and hours; part names jump to their band). Under it the pipeline demo with plain stage labels and a caption. The demo changes only when the reader presses "Next example": nothing moves on its own.
- **Debate** (`.debate`): panel on `--s1`; two sides with a top edge in blue and red.
- **Engineer block** (`details.eng`): blue-tinted, collapsed on the beginner path.
- **Quiz** (`.quiz`): sunk surface, options as full-width 44px buttons.
- **Badge / stamp** (`.badge` family: ring labels, freshness, tags): an uppercase mono label inside a 1px outline in its own colour, no fill.
- **Date stamp in running text** (`.claim .cb`): the date a fact was last checked, right after the fact. Text face, `--fs-xs`, sentence case, a grey `--line` outline. The text colour shows freshness: cyan when fresh, amber when due, red when overdue, grey for facts that do not age; those show the word "Source" in place of a date. It is inline, so it never wraps to a new line without the word before it. The "new" tag is the one filled badge.
- **Caption** (`.caption`): `--fs-sm`, `--mut`. The last line of a demo that explains what is illustrative.
- **Footer** (`.site-foot`): on the left the mark and name, the tagline and the date of the last update; on the right two short link lists, More and Legal. On phones the lists sit side by side and every link is `--ctl` tall. The footer does not repeat the main navigation.
- **Buttons**: `.btn` (secondary) and `.btn.pri` (the primary, solid amber). Toggles and segmented controls use `aria-pressed`; the pressed one gets an amber outline and a light amber tint, never the solid fill, so a selected option can't be mistaken for the action. Demos: every lab has a bold title, step counters read "Step N of M", and the button that restarts a sequence is "Start over".

## Reader

Chapters read like a book on phones and tablets. This is how chapters behave, not a mode readers have to switch on.

- **Compact header** (≤900px): wordmark and a Menu button in one row. It slides away while you scroll down and returns when you scroll up, near the top and near the end. A 2px amber progress line sits on its bottom edge on chapter pages, at every width.
- **Reader bar** (≤900px or touch screens, chapter pages only): Contents, part and chapter number with minutes left, Aa, and Next (the one amber action). `--bar-h` tall plus the device's safe area; it hides and returns with the header.
- **Sheet**: one dialog for everything that left the header. A bottom sheet on phones, a full-height side panel from 601px. Order on chapter pages: this chapter's sections (current one marked, read ones in ink), all chapters by part with done state, guide links, settings (Engineer boxes closed or open, text size, theme). On other pages, guide links come first.
- **Progress and resume**: progress is measured through the chapter text. Reaching the end marks the chapter done and shows "Chapter complete" above the pager. The position is remembered per chapter; on return a toast _offers_ to continue. Never jump without asking.
- **Text size**: S/M/L adjusts `--fs-base`, `--fs-md` and `--fs-lg` only, so every proportion holds.
- **Keyboard**: ← and → move between chapters, except while a control, a scrolling demo or the sheet has focus. Esc closes the sheet.

Motion is limited to the header, bar and sheet sliding in (0.2–0.25s), and to brief feedback on something the reader just pressed. It is off under reduced motion.

## Signatures

The four elements that make a page recognisably ours. Use them as specified, nowhere else.

1. **Header hints**: every chapter opens with a small strip of flat blocks that hints at its one main idea. Rectangles only, on a 640×88 grid: no words, no numbers, no outlines, no curves. Four colours with fixed meanings: blue (`--b`) is what the model is given, amber (`--y`) is what the model produces or the model at work, red (`--r`) is untrusted or wrong, grey (`--hint-n`) is everything else. Opacity shows weight; nothing goes below 0.12, so no block disappears in the dark theme. A hint is decorative (`aria-hidden`) and must point at the chapter's own idea; anything a reader has to read or compare belongs in a figure in the text. All hints live in `src/lib/hints.ts`.
2. **Block mark**: the brand mark is three lines of text drawn as blocks on a 32-unit grid, the last piece in amber: the text so far and the next word. No tile behind it. It takes the theme's blue and amber in the header and footer, where it is 28px. The wordmark is "Machinery Learning" in Instrument Sans 600, sentence case. In the lockup, mark and wordmark sit on one centre line, the mark about 1.9 times the type size (1.6 times in the share images) with a gap of about a third of the mark, and the mark's 4-unit inset pulled onto the text edge so the blocks line up with the text below. Keep clear space of half the mark's height around the lockup; below 16px use the mark alone. Every other copy is generated from `src/lib/hints.ts` at build time (`src/lib/og.ts`): the favicon (light and dark), the phone icon on the light background, and the files under `/brand/`: the mark in light, dark and one colour (where the next-word block becomes a 50% tint, so the idea survives), the lockup for light and dark grounds, and a square avatar on the dark ground. The PDF cover draws the mark in LaTeX; `scripts/check-design.mjs` fails if it drifts.
3. **Figure tags**: every lab panel in a chapter gets "Fig. n" on its top edge, numbered automatically. Don't number anything else.
4. **Date stamps**: every checkable fact carries the date it was last checked. In running text it is a quiet outlined label in the text face; on the Sources page and on the radar it is an uppercase mono badge.

Share images (`src/lib/og.ts`) use the dark tokens, the mark and wordmark, a sentence-case amber kicker, the large light title and, for chapters, the chapter's header hint. No grid and no corner marks.

## Writing in the interface

Sentence case everywhere. Quotes and apostrophes are typographic (“like this”, don’t) in everything that is read; the build converts straight ones (`src/lib/typography.mjs`). Code, form values, token and prompt examples and source excerpts stay exactly as written. No praise or chat wrappers in feedback text ("Well done!", "Great question"): say what happened. Labels say what happens ("Check the registry", not "Submit"). Illustrative numbers are labelled as illustrative in a caption. No dots (·) as separators between labels or metadata: write a comma or a sentence ("Chapter 3 of 8, Part 1"). Dots stay where they mean something: token boundaries in demos and multiplication.

## Engineer boxes

Depth without density. Open with the plain takeaway in one or two sentences. One idea per paragraph, two to four sentences each, with a bold run-in head as a signpost. Explain every term the first time it appears, in a few words or with a `<Term>`. Prefer one worked example with real numbers from a named model over a list of names. Cut detail only researchers need.

Give any mechanism with moving parts a figure: a step-through (Back / Next, "n of N", one highlighted part per step) or a static figure in plain lines and flat blocks. Use real shapes and sizes from a named model, and say in the caption what is illustrative. Figures inside Engineer boxes are not numbered. Check every figure at 390px wide: no clipped labels, no text over lines, no horizontal scrolling of key columns.

## Checks

- `node scripts/check-design.mjs`: no raw sizes, gaps, radii or hex colours outside the token block and the print section; no inline `style` attributes in HTML except custom properties (`style="--c:…"`) and SVG drawing attributes.
- `node scripts/check-typography.mjs`: the quote rules hold and no built page has straight quotes left in its text.
- axe (WCAG 2.1 AA) on every page, both themes.
- Visual check at 1280px and 390px wide before every release.
