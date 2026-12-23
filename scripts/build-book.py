#!/usr/bin/env python3
"""The guide as a book: a PDF (pandoc + LuaLaTeX), an EPUB and a Markdown copy (pandoc), all from the built site in dist/.

Run after `npm run build`:  python3 scripts/build-book.py   (writes dist/downloads/machinery-learning.pdf, .epub and .md)
Needs: pandoc 3.14 or later, LuaLaTeX from TeX Live (packages: book/texlive-packages.txt), Python packages in book/requirements.txt,
and a local Chrome for the pictures (scripts/book-shots.mjs; set CHROME_PATH to use another).

Front matter: a preface, then the newest field note as "About this edition". Then every chapter by part, with its
claims as notes (end of chapter in print, pop-up in the EPUB), demos as pictures of the states that teach (data-print), quiz answers
and a glossary at the back. Text inside <WebOnly> is left out, or replaced by its `book` text; "Try it: " is dropped
from headings. Each copy names its edition, build date and commit; "+" after the commit marks uncommitted changes.
"""
import datetime, glob, json, os, re, shutil, subprocess, sys, tempfile, zipfile
import yaml
from bs4 import BeautifulSoup

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DIST, BOOK = os.path.join(ROOT, 'dist'), os.path.join(ROOT, 'book')
SITE = 'https://machinerylearning.eu'
OUT = os.path.join(DIST, 'downloads')
MONTHS = 'January February March April May June July August September October November December'.split()

def run(*cmd, cwd=None):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if r.returncode: sys.exit(f'{cmd[0]} failed:\n{r.stdout[-3000:]}\n{r.stderr[-3000:]}')
    return r.stdout

def frontmatter(path):
    return yaml.safe_load(open(path, encoding='utf8').read().split('---')[1])

if not os.path.isdir(DIST): sys.exit('Book: no dist/ folder. Run "npm run build" first.')
PANDOC = tuple(int(x) for x in re.search(r'pandoc ([\d.]+)', run('pandoc', '--version'))[1].split('.'))
if PANDOC < (3, 14): sys.exit(f'Book: needs pandoc 3.14 or later, found {".".join(map(str, PANDOC))} (the template and the EPUB notes rely on its output)')

# ---- what goes in, and which version this is ----
site = yaml.safe_load(open(os.path.join(ROOT, 'src/data/site.yaml'), encoding='utf8'))
fm = {os.path.basename(f)[:-4]: frontmatter(f) for f in glob.glob(os.path.join(ROOT, 'src/content/chapters/*.mdx'))}
CHAPTERS = [s for part in site['parts'] for s in sorted((s for s, m in fm.items() if m['part'] == part['id']), key=lambda s: float(fm[s]['order']))]
notes = sorted(((str(frontmatter(f)['month']), os.path.basename(f)[:-3]) for f in glob.glob(os.path.join(ROOT, 'src/content/notes/*.md'))))
NOTE_MONTH, NOTE = notes[-1]
EDITION = f'{MONTHS[int(NOTE_MONTH[5:7]) - 1]} {NOTE_MONTH[:4]}'
git = lambda *a: run('git', '-C', ROOT, *a).strip()
COMMIT = git('rev-parse', '--short', 'HEAD') + ('+' if git('status', '--porcelain') else '')
TODAY = datetime.datetime.now(datetime.timezone.utc).date()
BUILT = f'{TODAY.day} {MONTHS[TODAY.month - 1]} {TODAY.year}'

work = tempfile.mkdtemp(prefix='book-')
shutil.copytree(os.path.join(BOOK, 'fonts'), os.path.join(work, 'fonts'))
run('node', os.path.join(ROOT, 'scripts/book-shots.mjs'), os.path.join(work, 'img'), *CHAPTERS)
manifest = json.load(open(os.path.join(work, 'img/manifest.json')))

# ---- one HTML document for pandoc ----
page = lambda p: BeautifulSoup(open(os.path.join(DIST, p, 'index.html'), encoding='utf8'), 'lxml')
doc = BeautifulSoup('<div id="book"></div>', 'lxml'); book = doc.find(id='book')
frag = lambda m: list(BeautifulSoup(m, 'lxml').body.contents)    # a copy: appending moves nodes out of a live list
short_month = lambda iso: f'{MONTHS[int(iso[5:7]) - 1][:3]} {iso[:4]}'

def el(name, text=None, **attrs):
    e = doc.new_tag(name, attrs={k.rstrip('_'): v for k, v in attrs.items()})
    if text is not None: e.string = text
    return e

def add(*nodes):
    for n in nodes: book.append(n)

refs = {f['id']: (f.get('data-verified', ''), [li.decode_contents() for li in f.select('ul li')]) for f in page('sources').select('[id].fact')}
glossary = json.load(open(os.path.join(ROOT, 'src/data/glossary.json'), encoding='utf8'))
terms_used, answers = set(), []

def convert(root, slug, label):
    """One page's prose as book markup."""
    for e in root.select('.web-only'): e.decompose()                    # describes the site or a demo
    for e in root.select('.book-only'):
        del e['hidden']
        if e.name == 'span': e.unwrap()
        else: e.name = 'p'; e.attrs = {}
    for h in root.find_all(['h2', 'h3']):                              # "Try it: install roulette" -> "Install roulette"
        t = h.get_text(' ', strip=True)
        if t.startswith('Try it: '): rest = t[len('Try it: '):]; h.string = rest[:1].upper() + rest[1:]
    for e in root.find_all(id=True): e['id'] = f'{slug}-{e["id"]}'    # ids are unique per page, not per book
    for e in root.find_all(True):                                      # the site's ARIA wiring points at ids that changed
        for a in [a for a in e.attrs if a.startswith('aria-') or a == 'role']: del e[a]
    for a in root.find_all('a', href=True):
        h = a['href']
        if h.startswith('#'): a['href'] = f'#{slug}-{h[1:]}'; continue
        m = re.match(r'^(?:\.\./\.\./|/)learn/([\w-]+)/?(#.*)?$', h)
        if m and m.group(1) in CHAPTERS: a['href'] = f'#ch-{m.group(1)}'
        elif h.startswith('../../'): a['href'] = SITE + '/' + h[6:]
        elif h.startswith('/') and not h.startswith('//'): a['href'] = SITE + h
    for c in root.select('span.claim'):                                # claim text stays; its date badge becomes a note
        cb = c.find('a', class_='cb'); cid = cb['href'].split('#')[-1]; cb.decompose()
        verified, rs = refs.get(cid, ('', []))
        fn = el('span', class_='fn')
        for x in frag('<br>'.join(rs) or f'<a href="{SITE}/sources/#{cid}">{SITE}/sources/#{cid}</a>'): fn.append(x)
        if verified: fn.append(el('br')); fn.append(f'Checked {short_month(verified)}.')
        c.append(fn); c.unwrap()
    for g in root.select('span.g'):
        k = g.get('data-k'); terms_used.add(k); g.name = 'a'; g.attrs = {'href': f'#g-{k}', 'class': 'term'}
    demos = root.select('.demo')
    if len(demos) != len(manifest.get(slug, {}).get('demos', [])): sys.exit(f'Book: {slug} has {len(demos)} demos but {len(manifest.get(slug, {}).get("demos", []))} pictures')
    for i, d in enumerate(demos):
        # every demo names itself (data-title); data-static on diagrams with nothing to press; data-print states
        # (scripts/book-shots.mjs) become one figure each, and only the last says where to try it
        title = d.get('data-title') or sys.exit(f'Book: {slug} demo {i + 1} has no data-title')
        static, shots, figs = d.has_attr('data-static'), manifest[slug]['demos'][i], []
        # captions without an id are left out of the pictures (book-shots.mjs) and printed here as text, links and all
        caps = [c for c in d.select('.caption') if not c.get('id') and 'print-keep' not in c.get('class', []) and c.get_text(strip=True)]
        for k, s in enumerate(shots):
            name = f'{title}: {s["label"]}' if s['label'] else title
            fig = el('figure')
            fig.append(el('img', src=f'img/{s["file"]}', alt=f'Diagram "{name}"' if static else f'The interactive demo "{name}"'))
            cap = el('figcaption'); cap.append(f'{name}{"" if name[-1] in ".?!" else "."}')
            if k == len(shots) - 1:
                for c in caps:
                    cap.append(' ')
                    for x in list(c.contents): cap.append(x)
                cap.append(f' {"Also" if static else "Interactive"} in the online guide: ')
                cap.append(el('a', f'machinerylearning.eu/learn/{slug}', href=f'{SITE}/learn/{slug}/'))
            fig.append(cap); figs.append(fig)
        d.replace_with(*figs)
    for e in root.select('details.eng'):
        box = el('div', class_='eng'); box.append(el('p', 'Engineer depth')); box.append(el('h3', e.select_one('.eng-title').get_text(strip=True)))
        for c in list(e.select_one('.eng-body').contents): box.append(c)
        e.replace_with(box)
    for a, file in zip(root.select('.note figure.art'), manifest.get(slug, {}).get('notes', []), strict=True):   # the scene goes below the note's title
        pic = el('div', class_='note-art'); pic.append(el('p')); pic.p.append(el('img', src=f'img/{file}', alt='')); a.find_parent('aside').find('b', recursive=False).insert_after(pic); a.decompose()
    for n in root.select('aside.note'):
        n.name = 'div'; k = n.select_one('.note-k'); b = n.find('b', recursive=False)
        if k: k.name = 'p'
        if b: b.name = 'h3'
    for q in root.select('div.quiz'):
        ans = int(q['data-answer']); opts = [b.get_text(' ', strip=True) for b in q.select('.qo button')]
        qq = q.select_one('.qq'); kind = qq.find('b').get_text(strip=True).rstrip('.')
        aid = f'qa-{slug}-{len(answers) + 1}'
        box = el('div', class_='quiz'); box.append(qq)
        ol = el('ol', type='A')
        for o in opts: ol.append(el('li', o))
        box.append(ol); p = el('p'); p.append(el('a', 'Answer', href=f'#{aid}')); box.append(p)
        answers.append((aid, label, kind, 'ABCDEFG'[ans], opts[ans], q.select_one('.qe span').get_text(strip=True)))
        q.replace_with(box)
    for b in root.select('.reading .rd-b'): b.string = f' ({b.get_text(strip=True)})'
    for s in root.select('.reading .rd-m, .reading .rd-w'): s.insert_before(el('br'))
    for x in root.select('nav, .pager, button, script'): x.decompose()
    for s in root.find_all('section'): s.name = 'div'
    return root

add(*frag(f'''<h1 class="unnumbered" id="preface">About this book</h1>
<p>Machinery Learning explains how AI systems like ChatGPT work: what happens between typing a question and getting an answer, what changes when a model starts acting as an agent, and how to judge the security risks and the claims made about these systems. It is written for readers without a technical background. Sections marked <em>Engineer depth</em> go further into the mechanics; you can skip them without losing the thread.</p>
<p>The guide lives online at <a href="{SITE}/">machinerylearning.eu</a> and is updated every month. This book is the {EDITION} edition. Each fact that can go out of date has a numbered note at the end of its chapter, with its source and the month it was last checked. Facts about products and benchmarks age fastest, so for anything checked many months ago, the online guide has the current version.</p>
<p>The online guide has interactive demos. Here they appear as pictures of the steps that matter, each with a link to try it. Each chapter ends with three questions; the answers are at the back of the book.</p>'''))
col = el('div', class_='colophon')
for x in frag(f'<p>{EDITION} edition: {site["editions"][0]["subtitle"]}. This copy was built on {BUILT} from commit {COMMIT}.</p><p>Text, diagrams and data are published under the Creative Commons Attribution-ShareAlike 4.0 licence (CC BY-SA 4.0): you may share and adapt them, with attribution, under the same licence. Product and company names belong to their owners. The guide names them only to explain or discuss them. It is independent, and none of these companies sponsors or endorses it. Corrections are welcome at <a href="https://github.com/rhaist/machinery-learning">github.com/rhaist/machinery-learning</a>.</p>'): col.append(x)
add(col)

note = page(f'notes/{NOTE}')
add(el('h1', 'About this edition', id='foreword', class_='unnumbered'))
sub = el('div', class_='subtitle'); sub.append(el('p', note.select_one('.page-head h1').get_text(' ', strip=True))); add(sub)
prose = convert(note.select_one('.page-text .prose'), 'foreword', 'About this edition')
for c in list(prose.contents): add(c)
add(el('div', class_='chapnotes'))

add(el('div', class_='mainmatter'))
part = None
for slug in CHAPTERS:
    p = page(f'learn/{slug}'); head = p.select_one('.chapter-grid .page-head')
    ptitle = next(x['title'] for x in site['parts'] if x['id'] == fm[slug]['part'])   # from the data, not the page's kicker wording
    if ptitle != part:                                                 # the part number comes from \part
        d = el('div', class_='part'); d.append(el('p', re.sub(r'^Part \d+:\s*', '', ptitle))); add(d); part = ptitle
    title = head.find('h1').get_text(' ', strip=True)
    # optional chapters are unnumbered online, so the book leaves them unnumbered too
    add(el('h1', title, id=f'ch-{slug}', **({'class_': 'unnumbered'} if fm[slug].get('extra') else {})))
    if manifest[slug].get('art'):
        a = el('div', class_='art'); pp = el('p'); pp.append(el('img', src=f'img/{manifest[slug]["art"]}', alt='')); a.append(pp); add(a)
    lede = head.select_one('.lede')
    if lede: d = el('div', class_='lede'); d.append(el('p', lede.get_text(' ', strip=True))); add(d)
    prose = convert(p.select_one('.chapter .prose'), slug, title)
    for c in list(prose.contents): add(c)
    add(el('div', class_='chapnotes'))

add(el('div', class_='appendix'))
add(el('h1', 'Answers to the questions', id='answers'))
last = None
for aid, label, kind, letter, text, expl in answers:
    if label != last: add(el('h2', label, class_='unnumbered')); last = label
    p = el('p'); p.append(el('span', id=aid)); p.append(el('strong', f'{kind}: {letter}.')); p.append(f' {text}. {expl}'); add(p)
add(el('h1', 'Glossary', id='glossary'))
dl = el('dl')
for k in sorted(terms_used, key=lambda k: glossary[k]['term'].lower()):
    dt = el('dt'); dt.append(el('span', glossary[k]['term'], id=f'g-{k}')); dl.append(dt); dl.append(el('dd', glossary[k]['def']))
add(dl)

open(os.path.join(work, 'book.html'), 'w', encoding='utf8').write(
    '<!doctype html>\n<html lang="en-GB"><head><meta charset="utf-8"><title>Machinery Learning</title></head><body>' + book.decode_contents() + '</body></html>\n')
open(os.path.join(work, 'meta.yaml'), 'w').write(yaml.safe_dump({'edition': EDITION, 'built': BUILT, 'builtiso': TODAY.isoformat(), 'commit': COMMIT,
    'booktitle': f"{site['headline']}, explained", 'booksubtitle': site['book_subtitle'], 'editionsub': site['editions'][0]['subtitle']}, allow_unicode=True))

# ---- PDF ----
run('pandoc', 'book.html', '-f', 'html', '-t', 'latex', f'--template={BOOK}/template.tex', f'--lua-filter={BOOK}/book.lua',
    '--top-level-division=chapter', '--metadata-file=meta.yaml', '-o', 'book.tex', cwd=work)
for _ in range(3):                                                     # contents, notes and cross-references settle in three runs
    run('lualatex', '-interaction=nonstopmode', '-halt-on-error', 'book.tex', cwd=work)
log = open(os.path.join(work, 'book.log'), encoding='utf8', errors='replace').read()
tall = [float(h) for h in re.findall(r'Overfull \\vbox \(([\d.]+)pt too high\) has occurred while \\output', log)]
if any(h > 5 for h in tall): sys.exit(f'Book: {len(tall)} pages run over their bottom margin, worst by {max(tall):.0f}pt (a box or figure too tall for its page; see book.log)')
overfull = [float(w) for w in re.findall(r'Overfull \\hbox \(([\d.]+)pt too wide\)', log) if float(w) > 1]
if re.search(r'Missing character', log): sys.exit('Book: a character is missing from the fonts (see "Missing character" in book.log)')

# ---- EPUB ----
fonts = os.path.join(ROOT, 'node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2'), \
        os.path.join(ROOT, 'node_modules/@fontsource/martian-mono/files/martian-mono-latin-400-normal.woff2')
run('pandoc', 'book.html', '-f', 'html', '-t', 'epub3', '-o', 'raw.epub', f'--lua-filter={BOOK}/book.lua', '--toc', '--toc-depth=1',
    '--split-level=1', f'--css={BOOK}/epub.css', *[f'--epub-embed-font={f}' for f in fonts], '--epub-cover-image=img/cover.png',
    f'--resource-path={work}', '--metadata-file=meta.yaml', f'--metadata-file={BOOK}/epub.yaml', '-M', f"subtitle={site['headline']}, explained",
    '-M', f'date={TODAY.isoformat()}', '-M', f'identifier=urn:machinerylearning:{NOTE_MONTH}:{COMMIT}', cwd=work)

# After pandoc, which sets the language, accessibility metadata, alt text and most DPUB-ARIA roles itself:
# each note gets back its number and a link to where it is cited (pandoc 3.14 writes pop-up notes without them, which
# readers without pop-ups list unnumbered), and the notes sections their role. The mimetype entry stays first and uncompressed.
def fix_xhtml(t):
    t = re.sub(r'(<aside\b[^>]*epub:type="footnote"[^>]*\bid="fn(\d+)"[^>]*>)', r'\1\n<a href="#fnref\2" class="footnote-back" role="doc-backlink">\2</a>. ', t)
    return re.sub(r'<section\b[^>]*epub:type="footnotes"[^>]*>', lambda m: m[0] if ' role=' in m[0] else m[0][:-1] + ' role="doc-endnotes">', t)

epub = os.path.join(work, 'book.epub')
with zipfile.ZipFile(os.path.join(work, 'raw.epub')) as zin, zipfile.ZipFile(epub, 'w') as zout:
    zout.writestr(zipfile.ZipInfo('mimetype'), zin.read('mimetype'), compress_type=zipfile.ZIP_STORED)
    for item in zin.infolist():
        if item.filename == 'mimetype': continue
        data = zin.read(item.filename)
        if item.filename.endswith('.xhtml'): data = fix_xhtml(data.decode('utf8')).encode('utf8')
        zout.writestr(item.filename, data, compress_type=zipfile.ZIP_DEFLATED)

# every link inside the EPUB must land on an element that exists
ids, links = {}, []
with zipfile.ZipFile(epub) as z:
    for n in z.namelist():
        if n.endswith('.xhtml'):
            t = z.read(n).decode('utf8'); f = os.path.basename(n)
            ids[f] = set(re.findall(r'\bid="([^"]+)"', t)); links += [(f, h) for h in re.findall(r'<a [^>]*href="([^"]+)"', t)]
broken = [(f, h) for f, h in links if not re.match(r'[a-z]+:', h) and '#' in h and h.split('#', 1)[1] not in ids.get(os.path.basename(h.split('#')[0]) or f, set())]
if broken: sys.exit(f'Book: {len(broken)} broken links in the EPUB, e.g. {broken[:3]}')
refs, backs = (sum(h.startswith(p) for _, h in links) for p in ('#fn', '#fnref'))
if refs - backs != backs: sys.exit(f'Book: {refs - backs} note references but {backs} notes link back (has pandoc changed its notes?)')

# ---- Markdown: the same text for AI tools and plain-text readers (listed in /llms.txt) ----
# Pictures are left out (their captions link to the demo online); links into the book point to the website instead,
# because GitHub-flavoured Markdown keeps no anchors. Strikeout, which the guide never uses, is off:
# with it, pandoc 3.15 writes every "~" as "\~".
md = run('pandoc', 'book.html', '-f', 'html', '-t', 'gfm-raw_html-strikeout', '--wrap=none', f'--lua-filter={BOOK}/book.lua', cwd=work)
md = re.sub(r'!\[[^\]]*\]\(img/[^)]*\)\s*', '', md)
md = re.sub(r'\]\(#ch-([\w-]+)\)', rf']({SITE}/learn/\1/)', md)
md = re.sub(r'\]\(#(g-[\w-]+)\)', rf']({SITE}/glossary/#\1)', md)
md = re.sub(r'\[([^\]]*)\]\(#[^)]*\)', r'\1', md)                       # other anchors (answers, sections) keep their text
for x in site['parts']:                                                  # parts keep their number in plain text
    md = md.replace(f"\n# {re.sub(r'^Part \d+:\s*', '', x['title'])}\n", f"\n# {x['title']}\n", 1)
if re.search(r'\]\((?:img/|#)', md): sys.exit('Book: the Markdown copy still has a local picture or anchor link')
md = (f"# {site['name']}: {site['headline']}, explained\n\n{site['book_subtitle']}. {EDITION} edition, built {BUILT} from commit {COMMIT}. "
      f"Online with interactive demos at {SITE}/. Licence: CC BY-SA 4.0.\n\n" + md)

os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'machinery-learning.md'), 'w', encoding='utf8').write(md)
shutil.copy(os.path.join(work, 'book.pdf'), os.path.join(OUT, 'machinery-learning.pdf'))
shutil.copy(epub, os.path.join(OUT, 'machinery-learning.epub'))
pages = re.search(r'Output written on book\.pdf \((\d+) pages', log)
print(f'Book: {EDITION} edition, built {BUILT}, commit {COMMIT}. PDF {pages.group(1) if pages else "?"} pages, '
      f'{len(CHAPTERS)} chapters, {sum(len(v.get("demos", [])) for k, v in manifest.items() if k != "cover")} pictures, '
      f'{len(answers)} questions, {len(terms_used)} glossary terms, {len(links)} EPUB links checked, Markdown {len(md) // 1000} kB'
      + (f'; {len(overfull)} lines overfull by more than 1pt' if overfull else '') + f'. Written to {os.path.relpath(OUT, ROOT)}/')
if '--keep' in sys.argv: print('Work folder:', work)
else: shutil.rmtree(work)
