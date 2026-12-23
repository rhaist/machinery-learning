#!/usr/bin/env node
// Lists claims (and src/data/horizons.yaml) that are past their half-life (and so fading on the site), claims never referenced, and claims whose
// sources are all on a vendor's own site (src/data/vendors.yaml) without "self-reported" in the text or a vendor_ok reason.
// Usage: node scripts/check-claims.mjs [--as-of YYYY-MM-DD] [--strict]
//   --strict exits 1 if any claim is stale (past 2x half-life). Used by the monthly update and CI.
import fs from 'node:fs';
import path from 'node:path';
import { load as parseYaml } from 'js-yaml';
import { freshness, monthsSince } from '../src/lib/freshness.mjs';
import { hostOf } from '../src/lib/webref.mjs';

const args = process.argv.slice(2);
const asOfArg = args.includes('--as-of') ? args[args.indexOf('--as-of') + 1] : null;
const today = asOfArg ? new Date(asOfArg + 'T00:00:00Z') : new Date();
const strict = args.includes('--strict');

const iso = d => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d));
const claims = parseYaml(fs.readFileSync('src/data/claims.yaml', 'utf8')).map(c => ({ ...c, verified: iso(c.verified) }));
const vendors = parseYaml(fs.readFileSync('src/data/vendors.yaml', 'utf8'))?.hosts ?? [];
const isVendor = u => vendors.some(h => hostOf(u) === h || hostOf(u).endsWith('.' + h));
const chapterDir = 'src/content/chapters';
const used = new Set();
for (const f of fs.readdirSync(chapterDir)) {
  for (const m of fs.readFileSync(path.join(chapterDir, f), 'utf8').matchAll(/<Claim id="([^"]+)"/g)) used.add(m[1]);
}
for (const f of fs.readdirSync('src/components')) {
  for (const m of fs.readFileSync(path.join('src/components', f), 'utf8').matchAll(/<Claim id="([^"]+)"|\bdemo\(['"]([^'"]+)['"]\)/g)) used.add(m[1] ?? m[2]);
}

const rows = { stale: [], aging: [], fresh: [], evergreen: [] };
const problems = [];
// a date in the future would keep a fact fresh for as long as the typo is off; one day's grace for time zones
const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const checkDate = (id, d) => {
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(Date.parse(d))) problems.push(`verified is not a YYYY-MM-DD date: ${id} (${d})`);
  else if (d > tomorrow) problems.push(`verified is in the future: ${id} (${d})`);
};
const ids = new Set();
for (const c of claims) {
  if (ids.has(c.id)) problems.push(`duplicate id: ${c.id}`);
  ids.add(c.id);
  checkDate(c.id, c.verified);
  if (c.half_life && !(c.sources && c.sources.length)) problems.push(`time-sensitive claim without sources: ${c.id}`);
  if (c.sources?.length && !c.evidence) problems.push(`claim without an evidence excerpt from its source: ${c.id}`);
  for (const u of c.sources ?? []) if (!/^https?:\/\/\S+$/.test(u)) problems.push(`malformed source URL in ${c.id}: ${u}`);
  if (c.evidence_src && !(c.sources ?? []).includes(c.evidence_src)) problems.push(`evidence_src is not one of the claim's sources: ${c.id}`);
  if (c.vendor_ok !== undefined && !(typeof c.vendor_ok === 'string' && c.vendor_ok.trim())) problems.push(`vendor_ok needs a short reason: ${c.id}`);
  const state = freshness(c.verified, c.half_life, today);
  rows[state].push(state === 'evergreen' ? c : { ...c, months: monthsSince(c.verified, today).toFixed(1) });
}
for (const id of used) if (!ids.has(id)) problems.push(`chapter references unknown claim: ${id}`);
// debates: both sides need sources; same freshness rules as claims
const debates = (parseYaml(fs.readFileSync('src/data/debates.yaml', 'utf8'))?.debates ?? []).map(d => ({ ...d, verified: iso(d.verified) }));
for (const d of debates) {
  checkDate('debate:' + d.id, d.verified);
  if (!d.sides || d.sides.length !== 2) problems.push(`debate needs exactly two sides: ${d.id}`);
  for (const sd of d.sides ?? []) if (!(sd.sources && sd.sources.length)) problems.push(`debate side without sources: ${d.id} / ${sd.label}`);
  const state = freshness(d.verified, d.half_life, today);
  if (state === 'aging' || state === 'stale') rows[state].push({ ...d, id: 'debate:' + d.id, months: monthsSince(d.verified, today).toFixed(1) });
}
// demo data with its own check date (src/data/horizons.yaml): same freshness rules as claims
const hz = parseYaml(fs.readFileSync('src/data/horizons.yaml', 'utf8'));
if (!hz?.source || !hz?.verified || !hz?.half_life || !hz?.models?.length) problems.push('horizons.yaml needs source, verified, half_life and models');
else { checkDate('data:horizons', iso(hz.verified)); const st = freshness(iso(hz.verified), hz.half_life, today); if (st === 'aging' || st === 'stale') rows[st].push({ id: 'data:horizons', verified: iso(hz.verified), half_life: hz.half_life, months: monthsSince(iso(hz.verified), today).toFixed(1) }); }
const unused = claims.filter(c => !used.has(c.id)).map(c => c.id);
const vendorOnly = claims.filter(c => c.sources?.length && c.sources.every(isVendor) && !c.vendor_ok && !/self-reported/i.test(c.text));

const out = [];
out.push(`# Claims freshness report (as of ${today.toISOString().slice(0, 10)})`, '');
out.push(`${claims.length} claims: ${rows.fresh.length} fresh, ${rows.aging.length} aging, ${rows.stale.length} stale, ${rows.evergreen.length} evergreen.`, '');
for (const state of ['stale', 'aging']) {
  if (!rows[state].length) continue;
  out.push(`## ${state === 'stale' ? 'Stale (past 2x half-life): re-verify or rewrite first' : 'Aging (past half-life): re-verify this month'}`, '');
  for (const c of rows[state]) out.push(`- \`${c.id}\`: verified ${c.verified}, ${c.months} months ago, half-life ${c.half_life}`);
  out.push('');
}
if (unused.length) out.push('## Not referenced by any chapter', '', ...unused.map(id => `- \`${id}\``), '');
if (vendorOnly.length) out.push('## Only the maker\'s own sources: add an independent source, say "self-reported", or give vendor_ok a reason', '',
  ...vendorOnly.map(c => `- \`${c.id}\`: ${[...new Set(c.sources.map(hostOf))].join(', ')}`), '');
if (problems.length) out.push('## Problems', '', ...problems.map(p => `- ${p}`), '');
const report = out.join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
if (problems.length || (strict && rows.stale.length)) process.exit(1);
