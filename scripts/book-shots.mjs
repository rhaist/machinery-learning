#!/usr/bin/env node
// Pictures for the book (called by scripts/build-book.py): every demo in its starting state and every chapter's header
// art, from the built site in dist/ (light theme, Engineer depth open), plus the EPUB cover. Writes manifest.json.
// Needs a local Chrome, like check-a11y.mjs (set CHROME_PATH to use another).
// Usage: node scripts/book-shots.mjs <out-dir> "<edition label>" <chapter-slug>...
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const [out, edition, ...slugs] = process.argv.slice(2);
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

// EPUB cover (the PDF draws its own): the site's mark and face on the dark ground
const cover = await ctx.newPage();
await cover.setViewportSize({ width: 800, height: 1280 });
await cover.goto(`${origin}/`);
await cover.evaluate((edition) => {
  const mark = document.querySelector('svg.mark').outerHTML;
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:#0d1014;color:#e6e8ea;padding:96px 72px;display:flex;flex-direction:column;justify-content:space-between;font-family:'Instrument Sans Variable',sans-serif">
    <div style="display:flex;align-items:center;gap:18px;font-weight:600;font-size:30px"><span style="width:52px;height:52px;display:inline-block">${mark}</span>Machinery Learning</div>
    <div><div style="font-weight:500;font-size:86px;line-height:1.02;letter-spacing:-2px">How AI like ChatGPT works, explained</div>
    <div style="margin-top:36px;font-size:30px;line-height:1.4;color:#9ba2a9">A field guide to language models, agents and AI security, in plain language</div></div>
    <div style="border-top:1px solid #262c34;padding-top:22px;font-size:24px;color:#9ba2a9;display:flex;justify-content:space-between"><span>${edition} edition</span><span>machinerylearning.eu</span></div></div>`;
  document.querySelector('svg.mark').style.cssText = 'width:52px;height:52px';
}, edition);
await cover.waitForTimeout(300);
await cover.screenshot({ path: path.join(out, 'cover.png') });
manifest.cover = 'cover.png';

fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
await browser.close(); server.close();
console.log(`Book pictures: ${slugs.length} chapters, ${Object.values(manifest).reduce((n, v) => n + (v.demos?.length ?? 0), 0)} demos`);
