#!/usr/bin/env node
// Pictures for the book (called by scripts/build-book.py): every demo in its starting state and every chapter's header
// art, from the built site in dist/ (light theme, Engineer depth open), plus the EPUB cover. Writes manifest.json.
// Needs a local Chrome, like check-a11y.mjs (set CHROME_PATH to use another).
// Usage: node scripts/book-shots.mjs <out-dir> <chapter-slug>...
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const [out, ...slugs] = process.argv.slice(2);
const dist = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(dist, rel);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
// bypassCSP: the style tweaks below are injected, which the site's policy would rightly refuse
const ctx = await browser.newContext({ viewport: { width: 760, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce', bypassCSP: true });
await ctx.addInitScript(() => { localStorage.setItem('lfg-theme', '"light"'); localStorage.setItem('lfg-depth', '"engineer"'); });
// Demos are shot narrower than the art, near the book's text width, so their type prints at close to body size
const narrow = await browser.newContext({ viewport: { width: 520, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce', bypassCSP: true });
await narrow.addInitScript(() => { localStorage.setItem('lfg-theme', '"light"'); localStorage.setItem('lfg-depth', '"engineer"'); });
// Paper has nothing to press: controls and <WebOnly> text go, its book text shows; everything but the demo is hidden.
// .print-skip: detail left out of the picture so it fits the page (the text around it covers it)
// .caption without an id: build-book.py prints it as text under the figure (links work, picture grows); .print-keep keeps one in
// .print-show: shown at full strength, for a step-through printed as a whole
const PRINT = `.demo.panel::after{display:none!important} html,body,main,.band,.chapter,.chapter-grid{background:transparent!important}
body *{visibility:hidden!important} .chapter .prose .demo,.chapter .prose .demo *{visibility:visible!important}
.demo .print-skip,.demo .caption:not([id]):not(.print-keep),.demo button:not(.print-keep),.demo input,.demo select,.demo textarea,.demo label:has(input),.demo .web-only{display:none!important}
.demo div.book-only[hidden]{display:block!important} .demo span.book-only[hidden]{display:inline!important}
.demo .print-show{opacity:1!important} .demo .scroll{overflow:visible!important} .demo .print-full{max-height:none!important;overflow:visible!important}`;

// A demo's print states come from data-print: [{"label": "…", "do": [["click", sel, times?], ["set", sel, value], ["expect", sel, text]]}].
// Each state is shot on a fresh page, so states don't depend on each other. Without data-print: the starting state.
// Returns [{file, label}], one picture per state; build-book.py makes each its own figure.
async function demoShots(slug, i) {
  const shots = [];
  for (let s = 0; ; s++) {
    const page = await narrow.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));   // a broken demo would print as an empty panel
    await page.goto(`${origin}/learn/${slug}/`);
    // data-print-width: a wide table that can't fit 520 px is shot wider, and prints smaller
    const d = page.locator('.chapter .prose .demo').nth(i), w = await d.getAttribute('data-print-width');
    if (w) await page.setViewportSize({ width: +w, height: 1000 });
    await page.addStyleTag({ content: PRINT });
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));   // demos that measure themselves redraw
    await page.waitForTimeout(600);
    const states = JSON.parse(await d.getAttribute('data-print') ?? '[{}]');
    const st = states[s];
    const err = await d.evaluate((e, acts) => {
      for (const [op, sel, arg] of acts) {
        const t = e.querySelector(sel);
        if (!t) return `no element "${sel}"`;
        if (op === 'click') for (let k = 0; k < (arg ?? 1); k++) t.click();
        else if (op === 'set') { t.value = arg; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); }
        // expect: a state that picks by position checks it got the right thing, so a reordered list fails the build
        else if (op === 'expect') { if (!t.textContent.includes(arg)) return `"${sel}" does not contain "${arg}"`; }
        else return `unknown action "${op}"`;
      }
    }, st.do ?? []);
    if (err) throw new Error(`Book picture ${slug} #${i}, state ${s}: ${err}`);
    await page.waitForTimeout(300);
    if (errors.length) throw new Error(`Book picture ${slug} #${i}, state ${s}: script error: ${errors[0]}`);
    // a picture must hold its whole demo: nothing may stick out of the panel
    const over = await d.evaluate(e => { const b = e.getBoundingClientRect(); return [...e.querySelectorAll('*')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.right > b.right + 1 || r.left < b.left - 1); }).map(x => x.tagName.toLowerCase() + (x.className?.baseVal ?? x.className ? '.' + String(x.className?.baseVal ?? x.className).split(' ')[0] : '')).slice(0, 3); });
    if (over.length) throw new Error(`Book picture ${slug} #${i}: wider than its panel (set data-print-width?) (${over.join(', ')})`);
    const m = 18;   // a margin, so labels sitting on the border are not cut off
    const bb = await d.evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; });
    const file = `demo-${slug}-${i}${states.length > 1 ? `-${s}` : ''}.png`;
    await page.screenshot({ path: path.join(out, file), fullPage: true, omitBackground: true, clip: { x: Math.max(0, bb.x - m), y: Math.max(0, bb.y - m), width: bb.width + 2 * m, height: bb.height + 2 * m } });
    shots.push({ file, label: st.label ?? '' });
    await page.close();
    if (s + 1 >= states.length) return shots;
  }
}

const manifest = {};
for (const slug of slugs) {
  const page = await ctx.newPage();
  await page.goto(`${origin}/learn/${slug}/`);
  // the book numbers its own figures; the art sits on the paper, not on the site's background
  await page.addStyleTag({ content: '.demo.panel::after{display:none!important} html,body,main,.band,.chapter,.chapter-grid,figure.art{background:transparent!important}' });
  await page.waitForTimeout(1200);
  manifest[slug] = { demos: [], art: null };
  const art = page.locator('figure.art');
  if (await art.count()) { manifest[slug].art = `art-${slug}.png`; await art.first().screenshot({ path: path.join(out, manifest[slug].art), omitBackground: true }); }
  const n = await page.locator('.chapter .prose .demo').count();
  await page.close();
  for (let i = 0; i < n; i++) manifest[slug].demos.push(await demoShots(slug, i));
}

// EPUB cover (the PDF draws its own): the cover on /book/ (src/components/BookCover.astro), taken out of the layout at 800 px
const cover = await ctx.newPage();
await cover.setViewportSize({ width: 800, height: 1280 });
await cover.goto(`${origin}/book/`);
const el = cover.locator('.book-cover');
await el.evaluate(e => { e.style.cssText = 'position:fixed;left:0;top:0;z-index:99;width:800px;border:0;border-radius:0'; });
await cover.waitForTimeout(300);
await el.screenshot({ path: path.join(out, 'cover.png') });
manifest.cover = 'cover.png';

fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
await browser.close(); server.close();
console.log(`Book pictures: ${slugs.length} chapters, ${Object.values(manifest).reduce((n, v) => n + (v.demos?.length ?? 0), 0)} demos`);
