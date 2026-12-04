// Reads research/references/supplied.bib: the BibTeX entries as the DOI registries returned them (scripts/fetch-bibtex.sh).
// An entry is changed only to correct an error verified against the paper, and then carries a "% corrected:" line that
// says what was changed. This module only reads the entries and formats references for display.
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'js-yaml';
import { esc } from './webref.mjs';

/** Parse the file into entries: { doi, type, key, fields, corrected } with field names in lower case. */
export function parseBib(text) {
  const out = [];
  for (const block of text.split(/^% doi: /m).slice(1)) {
    const nl = block.indexOf('\n');
    const doi = block.slice(0, nl).trim(), body = block.slice(nl + 1);
    const corrected = [...body.matchAll(/^% corrected: (.*)$/gm)].map((m) => m[1]);
    const head = /@(\w+)\s*\{\s*([^,\s]+)\s*,/.exec(body);
    if (!head) { out.push({ doi, error: 'no entry' }); continue; }
    const fields = {};
    let i = head.index + head[0].length;
    for (;;) {
      const m = /^\s*([A-Za-z]+)\s*=\s*/.exec(body.slice(i));
      if (!m) break;
      let j = i + m[0].length, value;
      if (body[j] === '{') { let depth = 0, k = j; for (; k < body.length; k++) { if (body[k] === '{') depth++; else if (body[k] === '}' && --depth === 0) break; } value = body.slice(j + 1, k); i = k + 1; }
      else if (body[j] === '"') { const k = body.indexOf('"', j + 1); value = body.slice(j + 1, k); i = k + 1; }
      else { const k = j + body.slice(j).search(/[,\n}]/); value = body.slice(j, k); i = k; }
      fields[m[1].toLowerCase()] = value.trim();
      const comma = /^\s*,/.exec(body.slice(i)); if (comma) i += comma[0].length;
    }
    out.push({ doi, type: head[1].toLowerCase(), key: head[2], fields, corrected });
  }
  return out;
}
export const readBib = (path = 'research/references/supplied.bib') => parseBib(fs.readFileSync(path, 'utf8'));

/** The DOI a source address stands for: told from the address itself, or looked up in `addresses` (address: DOI, from references.yaml). */
export function doiOfUrl(url, addresses = {}) {
  if (addresses[url]) return String(addresses[url]);
  let m = /arxiv\.org\/(?:abs|html|pdf)\/(\d{4}\.\d{4,5})/.exec(url);
  if (m) return `10.48550/arXiv.${m[1]}`;
  m = /nature\.com\/articles\/([a-z0-9-]+)/i.exec(url);
  if (m) return `10.1038/${m[1]}`;
  m = /doi\.org\/(10\.\d{4,9}\/\S+)/.exec(url) ?? /\/doi\/(?:[a-z]+\/)?(10\.\d{4,9}\/[^?#\s]+)/.exec(url);
  return m ? m[1] : null;
}

// --- display: plain text from the few TeX constructs the registries use ---
const untex = (s) => s.replace(/\$\\unicode\{x([0-9a-fA-F]+)\}\$/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\$([^$]*)\$/g, '$1').replace(/\\&/g, '&').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
/** Authors as { family, given }. A name in braces is an organisation and has no given name. */
export const authorsOf = (e) => (e.fields.author ?? '').split(/\s+and\s+/).filter(Boolean).map((a) => {
  if (a.startsWith('{') || !a.includes(',')) return { family: untex(a), given: '' };
  const [family, given] = a.split(/,\s*/, 2); return { family: untex(family), given: untex(given ?? '') };
});
// "Aidan N." -> "A. N.", "Ming-Wei" -> "M.-W."
const initials = (given) => given.split(/\s+/).filter(Boolean).map((w) => w.split('-').map((p) => p[0].toUpperCase() + '.').join('-')).join(' ');
const nameOf = (a) => esc(a.given ? `${initials(a.given)} ${a.family}` : a.family);
const authorList = (as) => as.length > 6 ? `${nameOf(as[0])} <i>et al.</i>` : as.length <= 2 ? as.map(nameOf).join(' and ') : `${as.slice(0, -1).map(nameOf).join(', ')}, and ${nameOf(as[as.length - 1])}`;

// BibTeX month names (jan to dec, in any spelling that starts with them) in IEEE's abbreviations
const MONTHS = { jan: 'Jan.', feb: 'Feb.', mar: 'Mar.', apr: 'Apr.', may: 'May', jun: 'Jun.', jul: 'Jul.', aug: 'Aug.', sep: 'Sep.', oct: 'Oct.', nov: 'Nov.', dec: 'Dec.' };
const month = (m) => (m ? MONTHS[m.slice(0, 3).toLowerCase()] ?? m : '');

/** One reference in IEEE style, as HTML. Built only from the supplied fields. */
export function formatReference(e) {
  const f = e.fields, as = authorsOf(e);
  const title = untex(f.title ?? '');
  const head = `${authorList(as)}, “${esc(title)}${/[?!]$/.test(title) ? '' : ','}”`;
  const when = [month(f.month), f.year].filter(Boolean).join(' ');
  const arxiv = /^10\.48550\/arxiv\.(.+)$/i.exec(f.doi ?? e.doi);
  if (arxiv) return `${head} ${esc(f.year ?? '')}, arXiv:${esc(arxiv[1])}.`;
  const doi = f.doi ? `, doi: ${esc(f.doi)}` : '';
  if (f.journal) return `${head} <i>${esc(untex(f.journal))}</i>${f.volume ? `, vol. ${esc(f.volume)}` : ''}${f.number ? `, no. ${esc(f.number)}` : ''}${f.pages ? `, pp. ${esc(f.pages)}` : ''}${when ? `, ${esc(when)}` : ''}${doi}.`;
  if (f.booktitle) return `${head} in <i>${esc(untex(f.booktitle))}</i>${f.year ? `, ${esc(f.year)}` : ''}${f.pages ? `, pp. ${esc(f.pages)}` : ''}${doi}.`;
  return `${head} ${esc(untex(f.publisher ?? ''))}${f.year ? `, ${esc(f.year)}` : ''}${doi}.`;
}

/**
 * Every source address the guide cites, in one list: the sources of claims, debates and figures, the links in the
 * chapters, and the works research/canon.yaml marks cited (an arXiv id as its arXiv address). Not included: the reading
 * list (suggestions, not evidence for a statement) and a derived figure's based_on (the inputs of our own calculation,
 * often raw data files; the page that publishes them goes in the figure's sources).
 * `canon: false` leaves out the canon's works (check-canon asks whether each is cited elsewhere).
 */
export function citedSources({ root = '.', canon: withCanon = true } = {}) {
  const yaml = (f) => load(fs.readFileSync(path.join(root, f), 'utf8'));
  const claims = yaml('src/data/claims.yaml') ?? [];
  const debates = yaml('src/data/debates.yaml')?.debates ?? [];
  const figures = yaml('src/data/figures.yaml')?.figures ?? [];
  const canon = withCanon ? yaml('research/canon.yaml')?.canon ?? [] : [];
  const dir = path.join(root, 'src/content/chapters');
  // shortcut: any http(s) address in a chapter counts, cut at the first ) ] or }; parse MDX links if a cited address ever has brackets
  const chapterLinks = fs.readdirSync(dir).flatMap((f) => fs.readFileSync(path.join(dir, f), 'utf8').match(/https?:\/\/[^\s)"'<>\]}]+/g) ?? [])
    .map((u) => u.replace(/[.,;:]+$/, ''));
  return [...new Set([
    ...claims.flatMap((c) => c.sources ?? []),
    ...debates.flatMap((d) => (d.sides ?? []).flatMap((s) => s.sources ?? [])),
    ...figures.flatMap((f) => f.sources ?? []),
    ...chapterLinks,
    ...canon.filter((c) => c.status === 'cited' && (c.url || c.id)).map((c) => c.url ?? `https://arxiv.org/abs/${c.id}`),
  ].map(String).filter((u) => /^https?:\/\//.test(u)))];
}

/** Every DOI among the cited addresses (citedSources), and the published version of a cited arXiv paper. */
export function citedDois(sources, links = {}) {
  const out = new Set();
  for (const u of sources) {
    const d = doiOfUrl(u, links.addresses);
    if (!d) continue;
    out.add(d);
    const pub = links.published?.[d.replace(/^10\.48550\/arXiv\./i, '')];
    if (pub) out.add(String(pub));
  }
  return [...out];
}

const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/**
 * Registries sometimes give the month as a word BibTeX does not know ("June", "Sept"). Replaces it with BibTeX's name
 * for that month and returns the "% corrected:" line that says so. Any other value is left alone.
 */
export function fixMonth(entry) {
  const m = /(\bmonth\s*=\s*)(\{\s*([A-Za-z]+)\.?\s*\}|([A-Za-z]+)\.?)(?=\s*[,}\n])/i.exec(entry);
  if (!m) return { entry, note: null };
  const given = m[3] ?? m[4];
  const name = MONTH_NAMES.find((n) => given.toLowerCase().startsWith(n));
  if (!name || given.toLowerCase() === name) return { entry, note: null }; // BibTeX's month names ignore case: May, Nov are fine
  const next = entry.slice(0, m.index) + m[1] + name + entry.slice(m.index + m[0].length);
  return { entry: next, note: `% corrected: month was supplied as ${given}, which BibTeX does not know; changed to ${name}.` };
}
