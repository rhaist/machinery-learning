// Scientific sources (research/references): every paper the guide cites has exactly one supplied BibTeX entry with an
// author, a title and a year, and every entry belongs to a cited paper. Cited papers without an entry are reported;
// --strict makes that an error. Web sources: every record belongs to a source and is well-formed.
import fs from 'node:fs';
import { load } from 'js-yaml';
import { readBib, doiOfUrl, citedDois, formatReference, fixMonth } from '../src/lib/bibtex.mjs';
import { readWeb, formatWebReference } from '../src/lib/webref.mjs';

const strict = process.argv.includes('--strict');
const problems = [], notices = [];

// The two rules that decide what is stored and what counts as a paper, checked on fixed cases (the data below only
// shows today's entries).
const monthCases = [
  ['@article{a,\n  month = {June},\n  year = 2020\n}', '@article{a,\n  month = jun,\n  year = 2020\n}', true],
  ['@article{a,\n  month = {Sept.},\n  year = 2020\n}', '@article{a,\n  month = sep,\n  year = 2020\n}', true],
  ['@article{a,\n  month = may,\n  year = 2020\n}', '@article{a,\n  month = may,\n  year = 2020\n}', false],
  ['@article{a,\n  month = {6},\n  year = 2020\n}', '@article{a,\n  month = {6},\n  year = 2020\n}', false],
];
for (const [input, want, noted] of monthCases) {
  const { entry, note } = fixMonth(input);
  if (entry !== want || !!note !== noted) problems.push(`rule: fixMonth(${JSON.stringify(input)}) gave ${JSON.stringify(entry)}${note ? ' with a note' : ''}`);
}
const doiCases = [
  ['https://arxiv.org/abs/2303.08774', '10.48550/arXiv.2303.08774'],
  ['https://arxiv.org/pdf/1706.03762v7', '10.48550/arXiv.1706.03762'],
  ['https://www.nature.com/articles/s41586-021-03819-2', '10.1038/s41586-021-03819-2'],
  ['https://doi.org/10.1145/3442188.3445922', '10.1145/3442188.3445922'],
  ['https://dl.acm.org/doi/pdf/10.1145/3442188.3445922', '10.1145/3442188.3445922'],
  ['https://openai.com/index/gpt-4-research/', null],
];
for (const [url, want] of doiCases) { const got = doiOfUrl(url); if (got !== want) problems.push(`rule: doiOfUrl(${url}) gave ${got}, expected ${want}`); }
if (doiOfUrl('https://example.org/paper', { 'https://example.org/paper': '10.1/x' }) !== '10.1/x') problems.push('rule: doiOfUrl ignores the addresses in references.yaml');
const links = load(fs.readFileSync('src/data/references.yaml', 'utf8')) ?? {};
const claims = load(fs.readFileSync('src/data/claims.yaml', 'utf8'));
const cited = citedDois(claims, links, load(fs.readFileSync('research/canon.yaml', 'utf8')).canon);
const isCited = (d) => cited.some((c) => c.toLowerCase() === d.toLowerCase());
const entries = readBib();
const byDoi = new Map();
for (const e of entries) {
  if (e.error) { problems.push(`${e.doi}: the supplied text is not a BibTeX entry`); continue; }
  const k = e.doi.toLowerCase();
  if (byDoi.has(k)) problems.push(`${e.doi}: more than one entry`);
  byDoi.set(k, e);
  for (const f of ['author', 'title', 'year']) if (!e.fields[f]) problems.push(`${e.doi}: no ${f}`);
  for (const a of (e.fields.author ?? '').split(/\s+and\s+/)) if (!a.trim() || /,\s*$/.test(a)) problems.push(`${e.doi}: broken author name "${a}"`);
  if (e.fields.month && !/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)$/i.test(e.fields.month) && !/^\d+$/.test(e.fields.month)) problems.push(`${e.doi}: month "${e.fields.month}" is not a BibTeX month name`);
  if (e.fields.doi && e.fields.doi.toLowerCase() !== k) problems.push(`${e.doi}: the entry is for another DOI (${e.fields.doi})`);
  try { formatReference(e); } catch (err) { problems.push(`${e.doi}: cannot be formatted (${err.message})`); }
}
for (const d of cited) if (!byDoi.has(d.toLowerCase())) (strict ? problems : notices).push(`${d}: cited, no BibTeX entry yet (run scripts/fetch-bibtex.sh)`);
for (const e of entries) if (!e.error && !isCited(e.doi)) problems.push(`${e.doi}: has an entry but is no longer cited; delete the entry`);

for (const [id, doi] of Object.entries(links.published ?? {})) {
  if (!byDoi.has(`10.48550/arxiv.${id}`.toLowerCase())) problems.push(`references.yaml: arXiv ${id} has no entry`);
  if (!byDoi.has(String(doi).toLowerCase())) problems.push(`references.yaml: ${doi} has no entry`);
}
const sources = new Set(claims.flatMap((c) => c.sources ?? []));
for (const [url, doi] of Object.entries(links.addresses ?? {})) {
  if (!sources.has(url)) problems.push(`references.yaml: ${url} is not a source in claims.yaml`);
}

// Web sources (research/references/web.json): every record belongs to a source in claims.yaml and is well-formed.
const web = readWeb();
for (const [url, r] of Object.entries(web)) {
  if (!sources.has(url)) { problems.push(`web.json: ${url} is not a source in claims.yaml`); continue; }
  if (!/^https?:\/\/[^\s"'<>]+$/.test(url)) problems.push(`web.json: ${url} is not a plain web address`);
  if (typeof r.title !== 'string' || !r.title.trim()) problems.push(`web.json: ${url} has no title`);
  if (!Array.isArray(r.authors) || r.authors.some((a) => typeof a !== 'string' || !a.trim() || a !== a.trim() || /@|https?:|["“”]/.test(a))) problems.push(`web.json: ${url} has a malformed author`);
  if (r.published && !/^\d{4}-\d{2}-\d{2}$/.test(r.published)) problems.push(`web.json: ${url} has a date that is not YYYY-MM-DD`);
  if (!['page text', 'by eye', 'tags'].includes(r.how)) problems.push(`web.json: ${url} does not say where its values come from`);
  if (r.title) try { formatWebReference(r, url, '2026-01-01'); } catch (err) { problems.push(`web.json: ${url} cannot be formatted (${err.message})`); }
}
for (const u of sources) if (!doiOfUrl(u, links.addresses) && !web[u]) (strict ? problems : notices).push(`${u}: cited, no record in web.json`);

for (const n of notices) console.log('  note: ' + n);
if (problems.length) { console.error(`References check: ${problems.length} problem(s)`); for (const p of problems) console.error('  ' + p); process.exit(1); }
console.log(`References check: OK (${Object.keys(web).length} web records, ${byDoi.size} BibTeX entries for ${cited.length} cited papers${notices.length ? `, ${notices.length} notes` : ''})`);
