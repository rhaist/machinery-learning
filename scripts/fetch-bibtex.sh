#!/usr/bin/env bash
# Downloads the BibTeX entry that the DOI registry (DataCite for arXiv, Crossref for journals) supplies
# for every DOI in research/references/dois.txt and appends it, unchanged, to research/references/supplied.bib.
# DOIs that already have an entry are skipped, so existing entries and their marked corrections stay as they are.
# To download one entry again, delete it from the file first. Afterwards the file is checked with scripts/validate-bibtex.sh.
# The responses are stored as text only. Nothing from them is executed.
set -euo pipefail
cd "$(dirname "$0")/.."
in=research/references/dois.txt
out=research/references/supplied.bib
touch "$out"
added=0; failed=0
while IFS= read -r doi; do
  case "$doi" in ''|'#'*) continue ;; esac
  if grep -qxF "% doi: $doi" "$out"; then continue; fi
  entry=$(curl --fail --silent --show-error --location --proto '=https' --max-time 30 --max-filesize 200000 \
          -H 'Accept: application/x-bibtex' "https://doi.org/$doi") || { echo "failed: $doi" >&2; failed=$((failed + 1)); sleep 1; continue; }
  printf '%% doi: %s\n%s\n\n\n' "$doi" "$entry" >> "$out"
  added=$((added + 1))
  sleep 1
done < "$in"
echo "$out: $added added, $failed failed, $(grep -c '^% doi: ' "$out") in total"
bash scripts/validate-bibtex.sh || echo "The file has problems, listed above. Check them before committing." >&2
