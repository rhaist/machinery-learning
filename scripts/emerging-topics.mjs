// Finds research terms that are rising fast across AI on arXiv, and checks each against the guide.
// Pass 1 counts terms in every paper title (no prior list of topics, so it can find what nobody named).
// Pass 2 asks OpenAlex, for the top terms only, who works on them (institutions, companies, how concentrated)
// and whether they spread into other fields, and asks Hugging Face whether models build on the top papers.
// Output: a Markdown report of candidates for leads. Popularity finds candidates; editorial judgement decides.
//
//   node scripts/emerging-topics.mjs [--asof 2026-11] [--top 40] [--cache .cache/emerging] [--out report.md]
//
// --asof is the last full month counted, so an older month backtests the method.
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const ASOF = arg('asof', new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 7));
const TOP = Number(arg('top', 40));
const CACHE = arg('cache', '.cache/emerging');
const OUT = arg('out', null);
const ARXIV = 'S4306400194'; // OpenAlex source id of arXiv
const SUBFIELDS = '1702|1707|1710|1711|1712'; // AI, vision, information systems, signal processing, software
const RECENT = 6, BASE = 12; // months: the recent window is compared with the year before it

fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, file) {
  const f = file && path.join(CACHE, file);
  if (f && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  for (let t = 0; t < 6; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'machinery-learning-research (open-source guide)' } });
    if (r.ok) { const j = await r.json(); if (f) fs.writeFileSync(f, JSON.stringify(j)); await sleep(120); return j; }
    if (r.status !== 429 && r.status < 500) throw new Error(`${r.status} ${url}`);
    await sleep(2000 * 2 ** t);
  }
  throw new Error(`gave up: ${url}`);
}

const months = (to, n) => Array.from({ length: n }, (_, i) => {
  const [y, m] = to.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
  return d.toISOString().slice(0, 7);
});
const lastDay = (ym) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).toISOString().slice(0, 10);
const recentMonths = months(ASOF, RECENT), baseMonths = months(recentMonths[0], BASE + 1).slice(0, BASE);

// ---- pass 1: every title of a month, cached per month (past months don't change much) ----
async function titles(ym) {
  const f = path.join(CACHE, `titles-${ym}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const out = [];
  // half months, because page numbers (no API key needed, unlike cursors) stop at 10,000 results
  for (const [d1, d2] of [[`${ym}-01`, `${ym}-15`], [`${ym}-16`, lastDay(ym)]]) {
    const filter = `primary_location.source.id:${ARXIV},primary_topic.subfield.id:${SUBFIELDS},from_publication_date:${d1},to_publication_date:${d2}`;
    for (let page = 1; ; page++) {
      const j = await get(`https://api.openalex.org/works?filter=${filter}&select=id,title&per_page=200&page=${page}`);
      for (const w of j.results) if (w.title) out.push(w.title);
      if (j.results.length < 200 || page * 200 >= 10000) { if (j.meta.count > 10000) process.stderr.write(`${d1}: only 10,000 of ${j.meta.count}\n`); break; }
    }
  }
  fs.writeFileSync(f, JSON.stringify(out));
  process.stderr.write(`${ym}: ${out.length} titles\n`);
  return out;
}

const STOP = new Set(('a an the of for and or in on with to from by via at as is are be its into over under using use based '
  + 'towards toward through without beyond than vs versus new novel how what when why which can do does we our your their '
  + 'study approach method methods framework model models analysis case paper results data system systems learning network '
  + 'networks deep neural efficient effective improving improved improve enhancing enhanced robust scalable simple large '
  + 'via task tasks performance evaluation evaluating benchmark benchmarking towards generalization understanding survey '
  + 'review application applications multi more less not all one two three part prediction detection classification').split(' '));
const norm = (w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

const surface = new Map(); // key -> {wording: count}, to show and search the commonest wording, not the stem
function terms(title) {
  const raw = title.replace(/<[^>]+>/g, ' ').replace(/[^A-Za-z0-9\- ]+/g, ' ').split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, '')).filter(Boolean);
  const toks = raw.map((t) => t.toLowerCase());
  const out = new Map();
  for (let n = 1; n <= 3; n++) for (let i = 0; i + n <= toks.length; i++) {
    const g = toks.slice(i, i + n);
    if (STOP.has(g[0]) || STOP.has(g[n - 1]) || g.some((t) => /^\d+$/.test(t) || /(19|20)\d\d/.test(t) || t.length < 2)) continue;
    // single words only when coined: two capitals or more (JEPA, LoRA, GRPO), so ordinary words don't swamp the list
    if (n === 1 && !/[A-Z].*[A-Z]/.test(raw[i])) continue;
    out.set(g.join(' ').split(/[- ]/).map(norm).join(' '), g.join(' ')); // world-model = world models
  }
  return out;
}

function count(list, keepSurface) {
  const c = new Map();
  for (const t of list) for (const [k, w] of terms(t)) {
    c.set(k, (c.get(k) ?? 0) + 1);
    if (keepSurface) { const m = surface.get(k) ?? new Map(); m.set(w, (m.get(w) ?? 0) + 1); surface.set(k, m); }
  }
  return c;
}

const R = [], B = [];
for (const m of baseMonths) B.push(...await titles(m));
for (const m of recentMonths) R.push(...await titles(m));
const cR = count(R, true), cB = count(B);
const a = 5 / B.length; // smoothing: a term needs some volume before its growth counts
let cand = [...cR].filter(([, n]) => n >= 25).map(([k, n]) => {
  const b = cB.get(k) ?? 0;
  const word = [...surface.get(k)].sort((p, q) => q[1] - p[1])[0][0];
  return { key: k, term: word, recent: n, base: b, growth: (n / R.length + a) / (b / B.length + a) };
}).filter((x) => x.growth >= 2).sort((x, y) => y.growth - x.growth);
// keep the most specific wording: drop a term when a longer one covers most of its papers
cand = cand.filter((x) => !cand.some((y) => y !== x && y.key.includes(x.key) && y.recent >= 0.7 * x.recent));
// and drop a longer term that only repeats a shorter, stronger one
cand = cand.filter((x) => !cand.some((y) => y !== x && x.key.includes(y.key) && y.recent >= x.recent && y.growth >= x.growth));
cand = cand.slice(0, TOP);

// ---- pass 2: who works on it, does it leave its field, is it in practice ----
const from = `${recentMonths[0]}-01`, to = lastDay(ASOF);
const prevFrom = `${baseMonths[0]}-01`, prevTo = lastDay(baseMonths.at(-1));
const q = (t) => encodeURIComponent(`"${t}"`);
const slug = (t) => t.replace(/\W+/g, '_');
const group = (t, by, f1, f2, extra = '') => get(
  `https://api.openalex.org/works?filter=title.search:${q(t)},from_publication_date:${f1},to_publication_date:${f2}${extra}&group_by=${by}&per_page=200`,
  `g-${ASOF}-${slug(t)}-${by}-${f1}${extra ? '-arxiv' : ''}.json`);

for (const x of cand) {
  const inst = await group(x.term, 'authorships.institutions.id', from, to, `,primary_location.source.id:${ARXIV}`);
  const types = await group(x.term, 'authorships.institutions.type', from, to, `,primary_location.source.id:${ARXIV}`);
  const fieldsNow = await group(x.term, 'primary_topic.field.id', from, to);
  const fieldsThen = await group(x.term, 'primary_topic.field.id', prevFrom, prevTo);
  const papers = inst.meta.count || 1;
  const gi = inst.group_by.filter((g) => g.key !== 'unknown');
  x.institutions = gi.length >= 199 ? '200+' : gi.length;
  x.topInst = gi[0] ? `${gi[0].key_display_name} (${Math.round((100 * gi[0].count) / papers)}%)` : '';
  const ty = Object.fromEntries(types.group_by.map((g) => [g.key_display_name, g.count]));
  const affil = Object.values(ty).reduce((s, n) => s + n, 0) || 1;
  x.company = Math.round((100 * (ty.company ?? 0)) / affil);
  const big = (j) => j.group_by.filter((g) => g.count >= 3).map((g) => g.key_display_name);
  x.fields = big(fieldsNow); x.newFields = x.fields.filter((f) => !big(fieldsThen).includes(f));
  const top = await get(`https://api.openalex.org/works?filter=title.search:${q(x.term)},primary_location.source.id:${ARXIV},from_publication_date:${from},to_publication_date:${to}&sort=cited_by_count:desc&per_page=5&select=ids,title,cited_by_count`,
    `top-${ASOF}-${slug(x.term)}.json`);
  x.examples = top.results.map((w) => ({ title: w.title, url: w.ids.arxiv ?? w.ids.doi, cites: w.cited_by_count }));
  x.models = 0;
  for (const w of top.results) {
    const id = (w.ids.arxiv ?? w.ids.doi ?? '').match(/(\d{4}\.\d{4,5})/i)?.[1];
    if (id) x.models += (await get(`https://huggingface.co/api/models?filter=arxiv:${id}&limit=100`, `hf-${id}.json`)).length;
  }
}

// ---- the guide: is the term in its chapters, glossary, claims, radar or debates? ----
const guide = [
  ...fs.readdirSync('src/content/chapters').map((f) => path.join('src/content/chapters', f)),
  ...['glossary.json', 'claims.yaml', 'radar.yaml', 'debates.yaml'].map((f) => path.join('src/data', f)),
].map((f) => fs.readFileSync(f, 'utf8')).join('\n').toLowerCase();
for (const x of cand) {
  const re = new RegExp(`\\b${x.key.split(' ').map((w) => w.replace(/-/g, '[- ]?') + '(?:s|es)?').join('[- ]')}\\b`);
  x.inGuide = re.test(guide);
}

const md = [
  `# Emerging terms in AI research, ${recentMonths[0]} to ${ASOF}`,
  '',
  `arXiv titles in AI, vision, information systems, signal processing and software (OpenAlex): ${R.length} papers in the last ${RECENT} months against ${B.length} in the ${BASE} months before.`,
  `Growth is the share of titles with the term, recent against before. Institutions, company share and fields count the last ${RECENT} months.`,
  '"Top institution" is the share of papers from the busiest one: high means one group, low means many. "New fields" are fields outside the term\'s earlier ones.',
  '"Models" counts Hugging Face models that name one of the five most cited recent papers. A candidate is a reason to look, never a reason to cite.',
  '',
  '| Term | Papers | Growth | Institutions | Top institution | Company | New fields | Models | In guide |',
  '|---|---:|---:|---:|---|---:|---|---:|---|',
  ...cand.map((x) => `| ${x.term} | ${x.recent} (${x.base}) | ${x.growth.toFixed(1)}× | ${x.institutions} | ${x.topInst} | ${x.company}% | ${x.newFields.join(', ')} | ${x.models} | ${x.inGuide ? 'yes' : '**no**'} |`),
  '',
  '## Most cited recent papers per term',
  '',
  ...cand.flatMap((x) => [`**${x.term}**`, '', ...x.examples.map((e) => `- [${e.title}](${e.url}) (${e.cites} citations)`), '']),
].join('\n');
if (OUT) fs.writeFileSync(OUT, md); else console.log(md);
