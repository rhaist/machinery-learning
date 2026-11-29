#!/usr/bin/env bash
# Downloads the BibTeX entry that the DOI registry (DataCite for arXiv, Crossref for journals) supplies
# for every DOI in research/references/dois.txt and saves them, unchanged, to research/references/supplied.bib.
# The responses are stored as text only. Nothing from them is executed.
set -euo pipefail
cd "$(dirname "$0")/.."
in=research/references/dois.txt
out=research/references/supplied.bib
: > "$out"
failed=0
while IFS= read -r doi; do
  case "$doi" in ''|'#'*) continue ;; esac
  printf '%% doi: %s\n' "$doi" >> "$out"
  if ! curl --fail --silent --show-error --location --proto '=https' --max-time 30 --max-filesize 200000 \
       -H 'Accept: application/x-bibtex' "https://doi.org/$doi" >> "$out"; then
    printf '%% FAILED\n' >> "$out"; echo "failed: $doi" >&2; failed=$((failed + 1))
  fi
  printf '\n\n' >> "$out"
  sleep 1
done < "$in"
echo "wrote $out: $(grep -c '^ *@' "$out" || true) entries, $failed failed"
