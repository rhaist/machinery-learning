#!/usr/bin/env bash
# Runs research/references/supplied.bib through the BibTeX tools that are installed: pandoc's citation reader and the
# classic bibtex program. Prints what they report. Exits with 1 if pandoc cannot read the file or bibtex reports an error.
# Warnings do not fail the run. Nothing from the file is executed.
set -uo pipefail
cd "$(dirname "$0")/.."
bib=research/references/supplied.bib
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
status=0
if command -v pandoc > /dev/null; then
  if pandoc -f bibtex -t csljson "$bib" > "$work/out.json" 2> "$work/pandoc.err"; then
    echo "pandoc: read $(grep -c '"id":' "$work/out.json") entries, $(grep -c . "$work/pandoc.err") warnings"
  else echo "pandoc: could not read the file"; status=1; fi
  cut -c1-200 "$work/pandoc.err"
else echo "pandoc: not installed, skipped"; fi
if command -v bibtex > /dev/null; then
  cp "$bib" "$work/supplied.bib"
  printf '\\relax\n\\citation{*}\n\\bibdata{supplied}\n\\bibstyle{plain}\n' > "$work/check.aux"
  (cd "$work" && bibtex check > check.out 2>&1)
  errors=$(grep -c -- '---line\|^I ' "$work/check.out")
  echo "bibtex: $errors errors, $(grep -c '^Warning' "$work/check.out") warnings"
  grep -E -B1 -- '---line|^I ' "$work/check.out" | grep -v '^--$' | cut -c1-200
  grep '^Warning' "$work/check.out" | cut -c1-200
  [ "$errors" -gt 0 ] && status=1
else echo "bibtex: not installed, skipped"; fi
exit $status
