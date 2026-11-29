#!/usr/bin/env node
// Web sources: reads each page's own metadata (title, authors, publication date) in a real browser and stores it in
// research/references/web.json. With --snapshots it also saves every page as a PDF, so the source stays available
// when a site is reorganised or taken down. The PDFs are private evidence: the folder is ignored by git.
//
//   node scripts/fetch-web-sources.mjs                 every web source in claims.yaml that has no record yet
//   node scripts/fetch-web-sources.mjs --snapshots     the same, and a PDF of each page in snapshots/
//   node scripts/fetch-web-sources.mjs --snapshots <dir>   PDFs in another folder
//   node scripts/fetch-web-sources.mjs --headed <url>  one page in a visible window (metadata only, no PDF)
//   node scripts/fetch-web-sources.mjs --again         read the metadata again, also where a record exists
//
// A record's `how` says where its title, authors and date come from: "tags" (the page's meta tags, read by this script)
// or "page text" (read from the visible page and confirmed there). Without --again this script never changes them;
// it only adds the PDF to records that have none.
//
// Sources with a DOI get their entry from scripts/fetch-bibtex.sh and are skipped here. Pages that cannot be read
// (blocked, gone, a challenge page, no title) are listed at the end and get no record. Nothing is typed by hand.
// The pages are read as data: their text is stored, never run. Needs a local Chrome (set CHROME_PATH to use another).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { load } from 'js-yaml';
import { chromium } from 'playwright-core';
import { doiOfUrl } from '../src/lib/bibtex.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'research/references/web.json');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const headed = flag('--headed'), again = flag('--again');
let snapshots = null;
if (flag('--snapshots')) { const next = args[args.indexOf('--snapshots') + 1]; snapshots = path.resolve(root, next && !/^(-|https?:)/.test(next) ? next : 'snapshots'); }
if (headed && snapshots) { console.error('Chrome saves PDFs only without a window: use --headed or --snapshots, not both.'); process.exit(2); }
const given = args.filter((a) => /^https?:\/\//.test(a));

const links = load(fs.readFileSync(path.join(root, 'src/data/references.yaml'), 'utf8')) ?? {};
const claims = load(fs.readFileSync(path.join(root, 'src/data/claims.yaml'), 'utf8'));
const sources = [...new Set(claims.flatMap((c) => c.sources ?? []))].filter((u) => !doiOfUrl(u, links.addresses));
const records = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
// A source is opened when it has no record yet, or when PDFs are wanted and it has none. A record's title, authors and
// date are kept as they are unless --again is given: they may have been read from the page's text and confirmed there.
const wanted = (u) => again || !records[u] || (snapshots && !records[u].snapshot);
const todo = (given.length ? given : sources).filter(wanted);
if (!todo.length) { console.log(`${out}: nothing to do, ${Object.keys(records).length} records`); process.exit(0); }
if (snapshots) fs.mkdirSync(snapshots, { recursive: true });

const clean = (s, max = 300) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const today = new Date().toISOString().slice(0, 10);
const fileName = (url) => { const u = new URL(url); return (u.hostname.replace(/^www\./, '') + u.pathname).replace(/[^A-Za-z0-9.-]+/g, '_').replace(/_+$/, '').slice(0, 120) + '-' + crypto.createHash('sha256').update(url).digest('hex').slice(0, 8); };
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const save = () => fs.writeFileSync(out, JSON.stringify(Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n');
// A page that a site shows instead of the article when it suspects automation, or when the article is gone.
const notThePage = /just a moment|attention required|access denied|verify (that )?you are (a )?human|are you a robot|captcha|page not found|^\s*404\b|^\s*403\b/i;

// Runs inside the page. Reads only what the page declares about itself.
const readMeta = () => {
  const all = (sel) => [...document.querySelectorAll(sel)].map((e) => (e.content || '').trim()).filter(Boolean);
  const ld = [];
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { (function walk(x) { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { ld.push(x); walk(x['@graph']); } })(JSON.parse(s.textContent)); } catch { /* not JSON */ }
  }
  const article = ld.find((x) => x.headline) || ld.find((x) => x.datePublished) || {};
  const names = (a) => [].concat(a || []).map((x) => x && (x.name || x)).filter((x) => typeof x === 'string');
  return {
    title: all('meta[property="og:title"],meta[name="citation_title"]')[0] || '',
    doc_title: document.title,
    authors: [...new Set([...all('meta[name="citation_author"],meta[name="author"]'), ...names(article.author)])],
    published: all('meta[property="article:published_time"],meta[name="citation_publication_date"],meta[name="date"]')[0] || article.datePublished || '',
  };
};

const failed = [];
const fail = (url, why) => { failed.push(`${url}\n    ${why}`); console.log(`  failed: ${why}`); };
const browser = await chromium.launch({ headless: !headed, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }) });
const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 900 }, acceptDownloads: false });

// A source that is a file (a PDF report, a download link): there is no page to read, so only the file is kept.
async function file(url) {
  const res = await context.request.get(url, { timeout: 60000, maxRedirects: 5 });
  if (!res.ok()) return fail(url, `HTTP ${res.status()}`);
  const type = (res.headers()['content-type'] || '').split(';')[0];
  const body = await res.body();
  const rec = { ...(again ? {} : records[url]), kind: 'file', type, read: records[url]?.read && !again ? records[url].read : today, sha256: sha256(body) };
  if (snapshots) { const ext = type === 'application/pdf' ? '.pdf' : path.extname(new URL(url).pathname) || '.bin'; fs.writeFileSync(path.join(snapshots, fileName(url) + ext), body); rec.snapshot = fileName(url) + ext; }
  records[url] = rec; save();
  console.log(`  file (${type}), no page metadata: its title has to be added by hand`);
}

let done = 0;
for (const [i, url] of todo.entries()) {
  console.log(`[${i + 1}/${todo.length}] ${url}`);
  const page = await context.newPage();
  try {
    if (/\.pdf($|[?#])/i.test(url)) { await file(url); continue; }
    let res;
    try { res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); }
    catch (e) { if (/download/i.test(e.message)) { await file(url); continue; } throw e; }
    if ((res?.headers()['content-type'] || '').startsWith('application/pdf')) { await file(url); continue; }
    if (!res || res.status() >= 400) { fail(url, `HTTP ${res?.status() ?? 'no answer'}`); continue; }
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    const m = await page.evaluate(readMeta);
    const title = clean(m.title) || clean(m.doc_title);
    if (!title) { fail(url, 'the page supplies no title'); continue; }
    if (notThePage.test(clean(m.doc_title)) || notThePage.test(title)) { fail(url, `not the article: "${clean(m.doc_title, 80)}"`); continue; }
    const fresh = { title: clean(m.title) || clean(m.doc_title), authors: m.authors.map((a) => clean(a, 80)).filter((a) => a && !/^https?:/.test(a) && !a.includes('@')).slice(0, 12), published: clean(m.published, 40).slice(0, 10), how: 'tags', read: today };
    if (page.url() !== url) fresh.final_url = page.url();
    const rec = records[url] && !again ? { ...records[url] } : fresh;
    if (snapshots) {
      await page.emulateMedia({ media: 'screen' });
      const pdf = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' } });
      fs.writeFileSync(path.join(snapshots, fileName(url) + '.pdf'), pdf);
      rec.snapshot = fileName(url) + '.pdf'; rec.sha256 = sha256(pdf);
    }
    records[url] = rec; save(); done++;
    console.log(`  ${rec.title}${rec.authors.length ? ' | ' + rec.authors.slice(0, 3).join(', ') : ''}${rec.published ? ' | ' + rec.published : ''}`);
  } catch (e) { fail(url, clean(e.message.split('\n')[0], 160)); }
  finally { await page.close(); await new Promise((r) => setTimeout(r, 500)); }
}
await browser.close();

console.log(`\n${out}: ${done} read now, ${Object.keys(records).length} records in total${snapshots ? `, PDFs in ${snapshots}` : ''}`);
if (failed.length) {
  console.log(`\n${failed.length} could not be read:`);
  for (const f of failed) console.log('  ' + f);
  console.log('\nTry these one at a time in a visible window: node scripts/fetch-web-sources.mjs --headed <url>');
}
