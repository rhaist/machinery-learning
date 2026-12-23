// Every link from one built page to another, or to a place on a page, lands on something that exists.
// Links to other sites are checked monthly by check-links.mjs. Run after `astro build`.
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'js-yaml';

const dist = path.resolve('dist');
const site = `https://${load(fs.readFileSync('src/data/site.yaml', 'utf8')).domain}`;
const built = /^\/downloads\/machinery-learning\.(pdf|epub|md)$/; // made after the site, by scripts/build-book.py
const files = fs.existsSync(dist) ? fs.readdirSync(dist, { recursive: true }).filter(f => f.endsWith('.html')) : [];
const text = s => s.replace(/&#38;|&amp;/g, '&');
const html = new Map(files.map(f => [path.join(dist, f), fs.readFileSync(path.join(dist, f), 'utf8')]));
const ids = new Map([...html].map(([f, t]) => [f, new Set([...t.matchAll(/\sid=(?:"([^"]*)"|([^\s>"]+))/g)].map(m => text(m[1] ?? m[2])))]));

const problems = new Set();
let links = 0;
for (const [file, t] of html) {
  const page = '/' + path.relative(dist, file).split(path.sep).join('/').replace(/index\.html$/, '');
  for (const m of t.matchAll(/<(?:a|link|img|script)\b[^>]*?\s(?:href|src)=(?:"([^"]*)"|([^\s>"]+))/g)) {
    const u = new URL(text(m[1] ?? m[2]), site + page);
    if (u.origin !== site || built.test(u.pathname)) continue;
    links++;
    const target = path.join(dist, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : '');
    if (!fs.existsSync(target)) problems.add(`${page}: no such page or file: ${u.pathname}`);
    else if (u.hash && ids.has(target) && !ids.get(target).has(decodeURIComponent(u.hash.slice(1)))) problems.add(`${page}: no such place on the page: ${u.pathname}${u.hash}`);
  }
}
if (!links) problems.add('no built pages with links found in dist/ (run astro build first)');
if (problems.size) { console.error(`Internal links check: ${problems.size} problem(s)`); for (const p of problems) console.error('  ' + p); process.exit(1); }
console.log(`Internal links check: OK (${links} links on ${html.size} pages)`);
