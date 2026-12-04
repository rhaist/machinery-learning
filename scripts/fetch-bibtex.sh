#!/usr/bin/env bash
# Downloads the BibTeX entry that the DOI registry (DataCite for arXiv, Crossref for journals) supplies for every paper
# the guide cites and appends it to research/references/supplied.bib. The DOIs come from every cited address (citedSources
# in src/lib/bibtex.mjs: claims, debates, figures, chapter links, the canon) and the links in src/data/references.yaml
# (scripts/bibtex-helper.mjs dois).
# An entry is stored as supplied. The one change made here is a month the registry gives as a word BibTeX does not know
# ("June", "Sept"): it is replaced with BibTeX's name for the month and marked with a "% corrected:" line.
# DOIs that already have an entry are skipped, so existing entries and their marked corrections stay as they are.
# To download one entry again, delete it from the file first. Afterwards run: node scripts/check-references.mjs
# The responses are stored as text only. Nothing from them is executed.
set -euo pipefail
cd "$(dirname "$0")/.."
out=research/references/supplied.bib
touch "$out"
dois=$(node scripts/bibtex-helper.mjs dois)  # read first: a failure inside <(...) would go unnoticed
added=0; failed=0
while IFS= read -r doi; do
  [ -n "$doi" ] || continue
  if grep -qixF "% doi: $doi" "$out"; then continue; fi
  entry=$(curl --fail --silent --show-error --location --proto '=https' --max-time 30 --max-filesize 200000 \
          -H 'Accept: application/x-bibtex' "https://doi.org/$doi") || { echo "failed: $doi" >&2; failed=$((failed + 1)); sleep 1; continue; }
  fixed=$(printf '%s' "$entry" | node scripts/bibtex-helper.mjs fix-month)
  printf '%% doi: %s\n%s\n\n\n' "$doi" "$fixed" >> "$out"
  added=$((added + 1))
  sleep 1
done <<< "$dois"
echo "$out: $added added, $failed failed, $(grep -c '^% doi: ' "$out") in total"
[ "$failed" -eq 0 ]
