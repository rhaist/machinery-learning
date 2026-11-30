import fs from 'node:fs';
import path from 'node:path';
import { load as parseYaml } from 'js-yaml';
import { readBib, doiOfUrl, formatReference } from './bibtex.mjs';
import { readWeb, formatWebReference } from './webref.mjs';

const dataDir = path.resolve('src/data');
const load = (f: string) => parseYaml(fs.readFileSync(path.join(dataDir, f), 'utf8')) as any;

export type Claim = {
  id: string; text: string; sources?: string[]; verified: string | Date;
  half_life?: number; status: string; evidence?: string; evidence_src?: string;
  vendor_ok?: string; // why the maker's own source is enough (a spec, price, release or its own research)
};
export type RadarEntry = {
  id: string; name: string; quadrant: string; chapter?: string; note: string;
  history: Record<string, string>;
};

const iso = (d: string | Date) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d));

export const claims: Claim[] = (load('claims.yaml') as Claim[]).map(c => ({ ...c, verified: iso(c.verified) }));
export const claimById = Object.fromEntries(claims.map(c => [c.id, c]));
export const debates: any[] = ((load('debates.yaml') as any)?.debates ?? []).map((d: any) => ({ ...d, verified: iso(d.verified) }));
export const debateById = Object.fromEntries(debates.map(d => [d.id, d]));
export const reading: Record<string, any[]> = (load('reading.yaml') as any) ?? {};
/** Host name of a link, without "www.". */
// Scientific sources: the supplied BibTeX entry for a source address, formatted for the Sources page.
const bibByDoi = new Map<string, any>(readBib().filter((e: any) => !e.error).map((e: any) => [e.doi.toLowerCase(), e]));
const refLinks = (load('references.yaml') ?? {}) as { published?: Record<string, string>; addresses?: Record<string, string> };
const webRecords: Record<string, any> = readWeb();
/** IEEE-style references for the sources of one fact: papers from their supplied BibTeX entry (an arXiv paper is followed by its published version), web pages from research/references/web.json. In the order the sources are listed. */
export function referencesFor(c: { sources?: string[]; verified?: any }): string[] {
  const out: string[] = [], seen = new Set<string>();
  const accessed = c.verified instanceof Date ? c.verified.toISOString().slice(0, 10) : String(c.verified ?? '');
  for (const u of c.sources ?? []) {
    const d = doiOfUrl(u, refLinks.addresses);
    let found = false;
    if (d) {
      const pub = refLinks.published?.[d.replace(/^10\.48550\/arXiv\./i, '')];
      for (const x of [d, pub]) if (x && bibByDoi.has(x.toLowerCase())) { found = true; if (!seen.has(x.toLowerCase())) { seen.add(x.toLowerCase()); out.push(formatReference(bibByDoi.get(x.toLowerCase()))); } }
    } else if (webRecords[u]?.title) { found = true; if (!seen.has(u)) { seen.add(u); out.push(formatWebReference(webRecords[u], u, accessed)); } }
    // a source without a record or entry yet is still listed, as its bare address
    if (!found && !seen.has(u)) { seen.add(u); const a = u.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); out.push(`<a href="${a}">${a}</a>`); }
  }
  return out;
}
export const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
export const glossary: Record<string, { term: string; def: string }> = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'glossary.json'), 'utf8'));

const radarRaw = load('radar.yaml');
export const quadrants: string[] = radarRaw.quadrants;
export const radarEntries: RadarEntry[] = radarRaw.entries.map((e: any) => ({
  ...e, history: Object.fromEntries(Object.entries(e.history).map(([k, v]) => [String(k), v as string])),
}));
export const radarMonths: string[] = [...new Set(radarEntries.flatMap(e => Object.keys(e.history)))].sort();
export const rings = ['research', 'emerging', 'shipping', 'faded'];

/** Ring of an entry in a given month (inherits the last earlier entry). */
export function ringAt(e: RadarEntry, month: string): string | null {
  const ks = Object.keys(e.history).filter(k => k <= month).sort();
  return ks.length ? e.history[ks[ks.length - 1]] : null;
}

/** Months since verification vs half-life → fresh | aging | stale | evergreen */
export function freshness(c: Claim, today = new Date()): string {
  if (!c.half_life) return 'evergreen';
  const v = new Date(iso(c.verified));
  const months = (today.getTime() - v.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
  return months < c.half_life ? 'fresh' : months < c.half_life * 2 ? 'aging' : 'stale';
}

export const site: { name: string; launched?: string | Date | null; tagline: string; repo: string; domain: string; legal: Record<string, string>; editions: { month: string; subtitle: string }[]; parts: { id: string; title: string; summary: string }[] } = load('site.yaml');
export const edition = [...site.editions].sort((a, b) => String(b.month).localeCompare(String(a.month)))[0];

/** Mixed review questions per part (src/data/reviews.yaml), keyed by part id. */
export const reviews: Record<string, { intro: string; questions: { q: string; options: string[]; answer: number; explain: string; from: string[] }[] }> = load('reviews.yaml');

/** Chapters grouped by part (in site.yaml order), each with its number inside the part. */
export function byPart<T extends { id: string; data: { order: number; part: string; extra?: boolean } }>(chapters: T[]) {
  const sorted = [...chapters].filter(c => !c.data.extra).sort((a, b) => a.data.order - b.data.order);
  return site.parts.map((p, pi) => {
    const list = sorted.filter(c => c.data.part === p.id);
    return { ...p, index: pi + 1, chapters: list.map((c, i) => ({ c, num: i + 1 })) };
  }).filter(p => p.chapters.length);
}

export const monthLabel = (m: string) =>
  new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Link to a prefilled "factual error" issue on GitHub. */
export function reportUrl(repo: string, o: { title: string; page: string; quote?: string }) {
  const q = new URLSearchParams({ template: 'factual-error.yml', title: `Correction: ${o.title}`, page: o.page });
  if (o.quote) q.set('claim', o.quote);
  return `${repo}/issues/new?${q.toString()}`;
}

/** Optional side pages of a part (frontmatter `extra: true`), in order. */
export const extrasOf = <T extends { data: { order: number; part: string; extra?: boolean } }>(chapters: T[], partId: string) =>
  chapters.filter(c => c.data.extra && c.data.part === partId).sort((a, b) => a.data.order - b.data.order);
