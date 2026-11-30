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
  const demos = page.locator('.chapter .prose .demo');
  for (let i = 0, n = await demos.count(); i < n; i++) {
    const f = `demo-${slug}-${i}.png`, m = 18;   // a margin, so labels sitting on the border are not cut off
    await demos.nth(i).scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
    const bb = await demos.nth(i).boundingBox();
    await page.screenshot({ path: path.join(out, f), clip: { x: Math.max(0, bb.x - m), y: Math.max(0, bb.y - m), width: bb.width + 2 * m, height: bb.height + 2 * m } });
    manifest[slug].demos.push(f);
  }
  await page.close();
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
