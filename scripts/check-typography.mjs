// Typographic quotes (src/lib/typography.mjs): the conversion rules hold, and every built page has been converted.
// Run after `astro build`.
import fs from 'node:fs';
import path from 'node:path';
import { curly, curlyHtml } from '../src/lib/typography.mjs';

const cases = [
  ['Why "the tests pass" is weak evidence', 'Why “the tests pass” is weak evidence'],
  ["A model can't tell your text from anyone else's", 'A model can’t tell your text from anyone else’s'],
  ["A colleague says: 'It checked them.' Is that right?", 'A colleague says: ‘It checked them.’ Is that right?'],
  ["models from the '90s", 'models from the ’90s'],
  ['("temperature")', '(“temperature”)'],
  ['He said: "It\'s \'done\'."', 'He said: “It’s ‘done’.”'],
  ['already “done” and don’t', 'already “done” and don’t'],
];
const html = [
  ['<p>Say "yes" to <code>print("no")</code> and <span class="ev">Source: "kept"</span>.</p>', '<p>Say “yes” to <code>print("no")</code> and <span class="ev">Source: "kept"</span>.</p>'],
  ['<p title="a &quot;b&quot; > c">the "<em>lethal</em>" trifecta</p>', '<p title="a &quot;b&quot; > c">the “<em>lethal</em>” trifecta</p>'],
  ['<p>it&#39;s</p><script>var a = "x";</script><option>"raw"</option>', '<p>it’s</p><script>var a = "x";</script><option>"raw"</option>'],
];
const problems = [];
for (const [input, want] of cases) { const got = curly(input); if (got !== want) problems.push(`rule: ${JSON.stringify(input)} gave ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); }
for (const [input, want] of html) { const got = curlyHtml(input); if (got !== want) problems.push(`page rule: ${input} gave ${got}`); }

const dist = path.resolve('dist');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []));
const pages = fs.existsSync(dist) ? walk(dist) : [];
if (!pages.length) problems.push('no built pages found in dist/ (run astro build first)');
for (const f of pages) { const page = fs.readFileSync(f, 'utf8'); if (curlyHtml(page) !== page) problems.push(`${path.relative(dist, f)}: straight quotes left in text`); }

if (problems.length) { console.error(`Typography check: ${problems.length} problem(s)`); for (const p of problems) console.error('  ' + p); process.exit(1); }
console.log(`Typography check: OK (${cases.length + html.length} rules, ${pages.length} pages)`);
