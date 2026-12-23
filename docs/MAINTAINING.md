# Maintaining

Notes for the maintainer: deployment, the domain, the monthly update and release checks.

## Deployment

Every push to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`). A weekly scheduled rebuild keeps freshness fading current even without commits. Pull requests run `.github/workflows/check.yml`: claims freshness (strict), design rules and the build.

Repository settings this relies on:

- **Pages:** source "GitHub Actions", custom domain `machinerylearning.eu`, **Enforce HTTPS** on. `public/CNAME` sets the domain too.
- **Domain verification** for `machinerylearning.eu` in the account's Pages settings (prevents domain takeover).
- **Branch protection on `main`:** require the Check workflow and a review for pull requests.
- **Security:** private vulnerability reporting, Dependabot alerts and security updates on.

### DNS (at the registrar)

| Type | Host | Value |
|---|---|---|
| A | @ | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153 |
| CNAME | www | rhaist.github.io |
| TXT | _github-pages-challenge-rhaist | (value from GitHub's domain verification) |

Check these against GitHub's documentation ("Managing a custom domain for your GitHub Pages site") before changing anything.

## The monthly update

The editor runs the update each month in an interactive session with an AI assistant, following [`research/MONTHLY_UPDATE.md`](../research/MONTHLY_UPDATE.md). The editorial calls stay with the editor. A scheduled reminder on the 1st lists stale claims, open leads and correction issues, and changes nothing. The update ends in one pull request on a branch named `update/YYYY-MM`. Review it like any other change: open the sources for every rewritten claim and radar move, read the field notes, and check the "Uncertain" and "Suspicious content" sections of the PR description.

Seen something between two updates that the guide may need? Add it to [`research/leads.yaml`](../research/leads.yaml) with a line on what to check. The next update works through the leads from the top, reports in its PR what became of each, and removes those it handled from the list.

An update PR may only change `src/data/`, `src/content/`, the table components, and the canon and leads lists under `research/`; changes to tooling go in a separate PR. CI rejects update PRs that touch `.claude/`, `.github/`, build configuration, package files, `scripts/`, `DESIGN.md` or the brief.

## References and checks

**References** (`research/references/`): The BibTeX entries of the scientific sources as the DOI registries supply them (`supplied.bib`). `scripts/fetch-bibtex.sh` downloads the entry for every cited paper that has none yet; it works out the DOIs from every address the guide cites (the sources of claims, debates and figures, the links in the chapters and the canon's cited works; the reading list is not counted) and the links in `src/data/references.yaml`. An entry is changed only to correct an error, and then carries a `% corrected:` line: month names BibTeX does not know are corrected by the script, anything else only after it was verified against the paper. Web sources have a record in `web.json` with the page's title, bylined authors and publication date; `how` says how the values were obtained: read from the visible page and confirmed by a check in the page (`page text`), read from the page and confirmed by the maintainer (`by eye`), or taken from the page's meta tags (`tags`). Published as `/references.bib` and shown as references on the Sources page

**Scripts** (`scripts/`): Checks: `check-data.mjs` (text in the data files is really text), `check-claims.mjs` (freshness, integrity, and facts that rest only on a vendor's own sources, listed in `src/data/vendors.yaml`), `check-figures.mjs` (every number in the chapters, field notes, glossary and radar notes has a source, calculation or illustration label), `check-canon.mjs`, `check-references.mjs`, `check-design.mjs` (design rules), `check-typography.mjs` (typographic quotes on every built page), `check-internal-links.mjs` (every link between built pages lands on a page and a place that exist) and `check-a11y.mjs` (axe on every built page), all run in CI; `check-links.mjs` (every source address still answers; runs monthly in CI). Data: `fetch-bibtex.sh` with `bibtex-helper.mjs` (BibTeX entries of cited papers), `vuln-wave.py` (monthly CVE counts for the patch-gap chapter, output in `src/data/vulnwave.json`), `next-token-probs.py` (measures a small open model's next-word probabilities for three demos; run by hand, output in `src/data/next-token-probs.json`)

## Links that block robots

Some sources answer the link checker with 403 although the page is there. Once such a link has been opened in a browser, add it to `research/links-blocked.yaml` with the date. The checker then only counts it, and any other blocked link shows up as a warning worth a look.

## Before a release or a big share

- `npm run check` passes locally.
- Visual check at 1280px and 390px wide, light and dark.
- Accessibility: axe on every page in both themes runs on every pull request (`npm run check:a11y` locally, after a build). The same run works every demo control and fails on any script error, so a renamed ID that breaks a demo fails the check. It finds what a machine can find; a keyboard and screen-reader pass by a person is still worth doing before a launch.
- `node scripts/check-claims.mjs` shows nothing aging or stale.

## Content-Security-Policy

Every page carries a policy (set in `astro.config.mjs`) that lets the browser run only the site's own scripts and load only from this site. Two things follow. A new inline `<script>` will be blocked unless it goes through `src/scripts/boot.js` or is a normal bundled script. A resource from another host (a font, an image, an embed) will be blocked until the policy names it; prefer to host it here. The pull-request check loads every page with the policy enforced and fails if anything is blocked.

## Legal pages

The legal notice and privacy notice read their details from `legal:` in `src/data/site.yaml`. Any value starting with `TODO` shows a visible draft warning on those pages.
