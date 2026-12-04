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

**Read it offline:** [PDF](https://machinerylearning.eu/downloads/machinery-learning.pdf) · [EPUB](https://machinerylearning.eu/downloads/machinery-learning.epub) · [about the book](https://machinerylearning.eu/book/)

## How it stays honest

Every fact that can go out of date lives in a claims registry with its sources, the date it was last verified and a re-check interval. Overdue facts fade on the page until someone re-verifies them. The full list is on the [Sources](https://machinerylearning.eu/sources/) page.

Where experts disagree, the chapter presents both sides at their strongest, with named proponents, primary sources and the evidence that would settle the question.

Each month a research run drafts an update as a pull request (re-verified claims, radar moves, field notes), and a human reviews every change before it is published. The [frontier radar](https://machinerylearning.eu/radar/) keeps its full history.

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

The PDF and EPUB are built from the built site with `npm run book` (after `npm run build`), into `dist/downloads/`. That needs Python 3 with `book/requirements.txt`, pandoc 3.14, TeX Live 2026 (scheme-small plus `book/texlive-packages.txt`) and a local Chrome. CI builds the book on every pull request, checks the EPUB with EPUBCheck and Ace by DAISY, and publishes it with the site.

## How the repository is organised

| Path | What lives there |
|---|---|
| `src/content/chapters/` | Chapters in MDX: plain-language core, `<Engineer>` depth blocks, `<Claim>` facts, `<Debate>` boxes, quizzes |
| `src/data/claims.yaml` | Every time-sensitive fact, with sources, `verified` date and `half_life` |
| `research/references/` | The BibTeX entries of the scientific sources as the DOI registries supply them (`supplied.bib`). `scripts/fetch-bibtex.sh` downloads the entry for every cited paper that has none yet; it works out the DOIs from every address the guide cites (the sources of claims, debates and figures, the links in the chapters and the canon's cited works; the reading list is not counted) and the links in `src/data/references.yaml`. An entry is changed only to correct an error, and then carries a `% corrected:` line: month names BibTeX does not know are corrected by the script, anything else only after it was verified against the paper. Web sources have a record in `web.json` with the page's title, bylined authors and publication date; `how` says how the values were obtained: read from the visible page and confirmed by a check in the page (`page text`), read from the page and confirmed by the maintainer (`by eye`), or taken from the page's meta tags (`tags`). Published as `/references.bib` and shown as references on the Sources page |
| `src/data/debates.yaml` | "Where experts disagree": two sides, proponents, sources, what would settle it |
| `src/data/radar.yaml` | The frontier radar, with an append-only history per entry |
| `src/data/glossary.json`, `reading.yaml` | Glossary terms and further reading per chapter |
| `src/data/site.yaml`, `reviews.yaml` | Site name, tagline and edition history; the mixed review questions per part |
| `src/content/notes/` | Monthly field notes, each with the corrections made that month |
| `src/components/`, `src/scripts/` | Demos and labs (Astro components plus guarded client scripts) |
| `research/` | The brief (`MONTHLY_UPDATE.md`), source list and open leads for the monthly update; `canon.yaml`, the works the guide is expected to know, each cited or excluded with a reason; `links-blocked.yaml`, sources that refuse automated requests but were opened in a browser |
| `scripts/` | Checks: `check-data.mjs` (text in the data files is really text), `check-claims.mjs` (freshness, integrity, and facts that rest only on a vendor's own sources, listed in `src/data/vendors.yaml`), `check-figures.mjs` (every number in the prose has a source, calculation or illustration label), `check-canon.mjs`, `check-references.mjs`, `check-design.mjs` (design rules), `check-typography.mjs` (typographic quotes on every built page) and `check-a11y.mjs` (axe on every built page), all run in CI; `check-links.mjs` (every source address still answers; runs monthly in CI). Data: `fetch-bibtex.sh` with `bibtex-helper.mjs` (BibTeX entries of cited papers), `vuln-wave.py` (monthly CVE counts for the patch-gap chapter, output in `src/data/vulnwave.json`), `next-token-probs.py` (measures a small open model's next-word probabilities for three demos; run by hand, output in `src/data/next-token-probs.json`) |
| `book/`, `scripts/build-book.py` | The book edition: LaTeX template, pandoc filter, EPUB stylesheet and fonts (OFL), and the script that assembles the chapters, takes pictures of the demos (`book-shots.mjs`) and writes the PDF and EPUB. Text that only makes sense on the website goes in `<WebOnly>`, with the book's wording in `book="…"` |
| [`DESIGN.md`](DESIGN.md) | The design system: tokens, type, layout, signatures and the rules CI enforces |
| [`docs/MAINTAINING.md`](docs/MAINTAINING.md) | Deployment, domain, the monthly update and release checks |
| [`docs/REVIEW.md`](docs/REVIEW.md) | Brief for expert reviewers: what to read, what to look for, how to report |
| `src/data/figures.yaml` | Sources or calculations for every other number in the text |

Built with [Astro](https://astro.build), Instrument Sans and Martian Mono (both self-hosted), and no client-side framework.

## Licence

Code is MIT ([LICENSE](LICENSE)). Text, diagrams and data are CC BY-SA 4.0 ([LICENSE-CONTENT](LICENSE-CONTENT)): you may reuse and adapt them with attribution, under the same licence.

Maintained by Robert Haist. Drafts are written with AI assistance; a human reviews and verifies every change before it is published.
