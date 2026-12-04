// research/canon.yaml lists works a researcher would expect the guide to know.
// Every `cited` entry must be cited somewhere in the guide (citedSources: claims, debates, figures, chapters); every
// `excluded` one needs a reason.
import fs from 'node:fs';
import { load } from 'js-yaml';
import { citedSources } from '../src/lib/bibtex.mjs';

const canon = load(fs.readFileSync('research/canon.yaml', 'utf8')).canon ?? [];
// what the guide cites, without the canon itself (citedSources counts the canon's cited works)
const blob = citedSources({ canon: false }).join('\n');
const problems = [];
for (const c of canon) {
  if (!['cited', 'excluded'].includes(c.status)) problems.push(`canon: bad status for ${c.id}`);
  if (c.status === 'excluded' && !c.reason) problems.push(`canon: excluded without a reason: ${c.title}`);
  const linked = c.url ? blob.includes(c.url) : new RegExp(`arxiv\\.org/(abs|html|pdf)/${String(c.id).replace('.', '\\.')}`).test(blob);
  if (c.status === 'cited' && !linked) problems.push(`canon: marked cited but not linked anywhere: ${c.id ?? c.url} ${c.title}`);
}
if (problems.length) { console.error(problems.map(p => '✗ ' + p).join('\n')); process.exit(1); }
console.log(`Canon check: OK (${canon.filter(c => c.status === 'cited').length} cited, ${canon.filter(c => c.status === 'excluded').length} excluded with reasons)`);
