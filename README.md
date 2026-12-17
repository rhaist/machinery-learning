# Machinery Learning

**A living field guide to how AI actually works.** [machinerylearning.eu](https://machinerylearning.eu)

[![Deploy](https://github.com/rhaist/machinery-learning/actions/workflows/deploy.yml/badge.svg)](https://github.com/rhaist/machinery-learning/actions/workflows/deploy.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Content: CC BY-SA 4.0](https://img.shields.io/badge/content-CC%20BY--SA%204.0-lightgrey.svg)](LICENSE-CONTENT)

[![Machinery Learning: how AI like ChatGPT works, updated every month](https://machinerylearning.eu/og/home.png)](https://machinerylearning.eu)

Most of us use AI tools every day without knowing what happens between typing a question and getting an answer. This guide explains it from the ground up, for two kinds of reader at once: each chapter is written in plain language with everyday analogies, and boxes marked *Engineer* fold open with the technical detail.

- **Part 1: Language models.** Tokens, attention, training, generation and limits. Eight chapters, each with a hands-on demo.
- **Part 2: Agents.** The agent loop; context, memory, plug-ins and sandboxes; what agents get done; the models and software around the model; how to tell when they fail. Five chapters.
- **Part 3: Trust & security.** Prompt injection, agent permissions, the AI supply chain, where your data goes, what AI is doing to the security industry, and how to judge AI claims. Six chapters with interactive labs.
- **Part 4: Looking ahead.** Where research is heading, and the guide's main points and habits on one page.

**Read it offline:** [PDF](https://machinerylearning.eu/downloads/machinery-learning.pdf) · [EPUB](https://machinerylearning.eu/downloads/machinery-learning.epub) · [Markdown](https://machinerylearning.eu/downloads/machinery-learning.md) · [about the book](https://machinerylearning.eu/book/)

## How it stays honest

Every fact that can go out of date lives in a claims registry with its sources, a short excerpt copied from the source, the date it was last verified and a re-check interval. Overdue facts fade on the page until someone re-verifies them. The full list is on the [Sources](https://machinerylearning.eu/sources/) page.

Automated checks back this up:

- Every other number in the text has a source, a calculation or an "illustrative" label; CI fails a change that adds one without.
- Facts whose only source is the maker's own site are listed for the monthly update, which adds an independent source, marks them self-reported, or records why the maker is the right source (its own price, specification or policy).
- Every cited paper has a BibTeX entry from its DOI registry, and every cited web page a record of its title, authors and date; CI checks both.
- A monthly job checks that every source address still answers.

Mistakes in published pages are corrected and listed under "What we got wrong" in that month's [field note](https://machinerylearning.eu/notes/).

Where experts disagree, the chapter presents both sides at their strongest, with named proponents, primary sources and the evidence that would settle the question.

Each month the editor and an AI assistant prepare an update as a pull request (re-verified claims, radar moves, field notes). The editor makes the editorial calls and checks every change before it is published. The [frontier radar](https://machinerylearning.eu/radar/) keeps its full history.

The site sets no cookies, does no tracking and makes no third-party requests. Reading progress stays in your browser.

## Spotted an error?

Please [open an issue](https://github.com/rhaist/machinery-learning/issues/new/choose). There are templates for factual errors, broken sources and suggestions. Corrections with a primary source help most. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Running it locally

Requires Node.js 22.12 or later (CI uses the current LTS, Node 26).

```sh
npm ci
npm run dev        # http://localhost:4321/
npm run check      # data, claims (strict), figures, canon, references, design rules, build, typography
```

The PDF, EPUB and a Markdown copy (listed in `/llms.txt` for AI tools) are built from the built site with `npm run book` (after `npm run build`), into `dist/downloads/`. That needs Python 3 with `book/requirements.txt`, pandoc 3.14, TeX Live 2026 (scheme-small plus `book/texlive-packages.txt`) and a local Chrome. CI builds the book on every pull request, checks the EPUB with EPUBCheck and Ace by DAISY, and publishes it with the site.

## How the repository is organised

| Path | What lives there |
|---|---|
| `src/content/chapters/` | Chapters in MDX: plain-language core, `<Engineer>` depth blocks, `<Claim>` facts, `<Debate>` boxes, quizzes |
| `src/data/claims.yaml` | Every time-sensitive fact, with sources, `verified` date and `half_life` |
| `research/references/` | BibTeX entries of the cited papers as the DOI registries supply them (`supplied.bib`) and a record for every cited web page (`web.json`); published as `/references.bib`. Details in [MAINTAINING](docs/MAINTAINING.md#references-and-checks) |
| `src/data/debates.yaml` | "Where experts disagree": two sides, proponents, sources, what would settle it |
| `src/data/radar.yaml` | The frontier radar, with an append-only history per entry |
| `src/data/horizons.yaml`, `next-token-probs.json`, `vulnwave.json` | Data behind the demos: METR's time horizons (checked and re-dated like a claim), a small open model's next-word probabilities, monthly CVE counts |
| `src/data/glossary.json`, `reading.yaml` | Glossary terms and further reading per chapter |
| `src/data/site.yaml`, `reviews.yaml` | Site name, tagline and edition history; the mixed review questions per part |
| `src/content/notes/` | Monthly field notes, each with the corrections made that month |
| `src/components/`, `src/scripts/` | Demos and labs (Astro components plus guarded client scripts) |
| `research/` | The brief (`MONTHLY_UPDATE.md`), source list and open leads for the monthly update; `canon.yaml`, the works the guide is expected to know, each cited or excluded with a reason; `links-blocked.yaml`, sources that refuse automated requests but were opened in a browser |
| `scripts/` | The checks CI runs on every pull request (data, claims, figures, canon, references, design, typography, accessibility), the monthly link check, and the scripts that fetch BibTeX and measure demo data. Details in [MAINTAINING](docs/MAINTAINING.md#references-and-checks) |
| `/brand/` (built from `src/lib/hints.ts`) | The mark in light, dark and one colour (SVG), the lockup for light and dark grounds and a square avatar (PNG), at machinerylearning.eu/brand/. Rules in DESIGN.md › Signatures |
| `book/`, `scripts/build-book.py` | The book edition: LaTeX template, pandoc filter, EPUB stylesheet and fonts (OFL), and the script that assembles the chapters, takes pictures of the demos (`book-shots.mjs`) and writes the PDF and EPUB. Text that only makes sense on the website goes in `<WebOnly>`, with the book's wording in `book="…"` |
| [`DESIGN.md`](DESIGN.md) | The design system: tokens, type, layout, signatures and the rules CI enforces |
| [`AGENTS.md`](AGENTS.md) | Instructions for AI coding agents, which `CLAUDE.md` imports: the rules that keep facts sourced and fresh, and pointers to the briefs |
| [`docs/MAINTAINING.md`](docs/MAINTAINING.md) | Deployment, domain, the monthly update and release checks |
| [`docs/REVIEW.md`](docs/REVIEW.md) | Brief for expert reviewers: what to read, what to look for, how to report |
| `src/data/figures.yaml` | Sources or calculations for every other number in the text |

Built with [Astro](https://astro.build), Instrument Sans and Martian Mono (both self-hosted), and no client-side framework.

## Licence

Code is MIT ([LICENSE](LICENSE)). Text, diagrams and data are CC BY-SA 4.0 ([LICENSE-CONTENT](LICENSE-CONTENT)): you may reuse and adapt them with attribution, under the same licence.

Maintained by Robert Haist. Drafts are written with AI assistance; a human reviews and verifies every change before it is published.
