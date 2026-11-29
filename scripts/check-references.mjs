// Scientific sources (research/references): every DOI listed has exactly one supplied BibTeX entry with an author, a title
// and a year, and every paper cited in claims.yaml is listed. Papers without an entry are reported; --strict makes that an error.
import fs from 'node:fs';
import { load } from 'js-yaml';
import { readBib, doiOfUrl, formatReference } from '../src/lib/bibtex.mjs';
import { readWeb, formatWebReference } from '../src/lib/webref.mjs';

const strict = process.argv.includes('--strict');
const problems = [], notices = [];
const listed = fs.readFileSync('research/references/dois.txt', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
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
for (const d of new Set(listed)) if (!byDoi.has(d.toLowerCase())) (strict ? problems : notices).push(`${d}: listed in dois.txt, no entry yet (run scripts/fetch-bibtex.sh)`);
for (const e of entries) if (!e.error && !listed.some((d) => d.toLowerCase() === e.doi.toLowerCase())) problems.push(`${e.doi}: has an entry but is not listed in dois.txt`);

const links = load(fs.readFileSync('src/data/references.yaml', 'utf8')) ?? {};
for (const [id, doi] of Object.entries(links.published ?? {})) {
  if (!byDoi.has(`10.48550/arxiv.${id}`.toLowerCase())) problems.push(`references.yaml: arXiv ${id} has no entry`);
  if (!byDoi.has(String(doi).toLowerCase())) problems.push(`references.yaml: ${doi} has no entry`);
}
const claims = load(fs.readFileSync('src/data/claims.yaml', 'utf8'));
const sources = new Set(claims.flatMap((c) => c.sources ?? []));
for (const [url, doi] of Object.entries(links.addresses ?? {})) {
  if (!sources.has(url)) problems.push(`references.yaml: ${url} is not a source in claims.yaml`);
  if (!listed.some((l) => l.toLowerCase() === String(doi).toLowerCase())) problems.push(`references.yaml: ${doi} is not listed in dois.txt`);
}
const cited = new Set([...sources].map((u) => doiOfUrl(u, links.addresses)).filter(Boolean));
for (const d of cited) if (!listed.some((l) => l.toLowerCase() === d.toLowerCase())) (strict ? problems : notices).push(`${d}: cited in claims.yaml, not listed in dois.txt`);

// Web sources (research/references/web.json): every record belongs to a source in claims.yaml and is well-formed.
const web = readWeb(); let webMissing = 0;
for (const [url, r] of Object.entries(web)) {
  if (!sources.has(url)) { problems.push(`web.json: ${url} is not a source in claims.yaml`); continue; }
  if (!/^https?:\/\/[^\s"'<>]+$/.test(url)) problems.push(`web.json: ${url} is not a plain web address`);
  if (typeof r.title !== 'string' || !r.title.trim()) problems.push(`web.json: ${url} has no title`);
  if (!Array.isArray(r.authors) || r.authors.some((a) => typeof a !== 'string' || !a.trim() || a !== a.trim() || /@|https?:|["“”]/.test(a))) problems.push(`web.json: ${url} has a malformed author`);
  if (r.published && !/^\d{4}-\d{2}-\d{2}$/.test(r.published)) problems.push(`web.json: ${url} has a date that is not YYYY-MM-DD`);
  if (!['page text', 'by eye', 'tags'].includes(r.how)) problems.push(`web.json: ${url} does not say where its values come from`);
  if (r.title) try { formatWebReference(r, url, '2026-01-01'); } catch (err) { problems.push(`web.json: ${url} cannot be formatted (${err.message})`); }
}
for (const u of sources) if (!doiOfUrl(u, links.addresses) && !web[u]) webMissing++;
if (webMissing) notices.push(`${webMissing} web sources have no record in web.json`);

for (const n of notices) console.log('  note: ' + n);
if (problems.length) { console.error(`References check: ${problems.length} problem(s)`); for (const p of problems) console.error('  ' + p); process.exit(1); }
console.log(`References check: OK (${Object.keys(web).length} web records, ${byDoi.size} entries, ${cited.size} papers cited in claims${notices.length ? `, ${notices.length} notes` : ''})`);
