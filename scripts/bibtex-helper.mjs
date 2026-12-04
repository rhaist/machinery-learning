#!/usr/bin/env node
// Helpers for scripts/fetch-bibtex.sh.
//   node scripts/bibtex-helper.mjs dois          every DOI the guide cites, one per line
//   node scripts/bibtex-helper.mjs fix-month     reads one entry on stdin, writes it with a known month name corrected;
//                                                a "% corrected:" line goes first when something was changed
import fs from 'node:fs';
import { load } from 'js-yaml';
import { citedDois, fixMonth } from '../src/lib/bibtex.mjs';

const cmd = process.argv[2];
if (cmd === 'dois') {
  const claims = load(fs.readFileSync('src/data/claims.yaml', 'utf8'));
  const links = load(fs.readFileSync('src/data/references.yaml', 'utf8')) ?? {};
  process.stdout.write(citedDois(claims, links, load(fs.readFileSync('research/canon.yaml', 'utf8')).canon).join('\n') + '\n');
} else if (cmd === 'fix-month') {
  const { entry, note } = fixMonth(fs.readFileSync(0, 'utf8'));
  process.stdout.write((note ? note + '\n' : '') + entry);
} else {
  console.error('usage: bibtex-helper.mjs dois | fix-month');
  process.exit(2);
}
