// Typographic quotes for text that does not pass through Markdown: titles, summaries, quiz and glossary text, captions.
// Chapter prose already gets them from the Markdown pipeline. Runs over the built pages (see astro.config.mjs) and on share-image text.
// Left untouched: code, form values, token and prompt examples, source excerpts (verbatim quotations), scripts, styles, attributes.

const OPENERS = new Set(['', ' ', '\n', '\t', '\r', ' ', '(', '[', '{', '—', '–', '-', '/', '“', '‘']);
const isWord = (c) => /[\p{L}\p{N}]/u.test(c);
const ENTITY_CHAR = { '&nbsp;': ' ', '&#160;': ' ', '&mdash;': '—', '&ndash;': '–', '&ldquo;': '“', '&lsquo;': '‘' };

/** Straight quotes to typographic ones in plain text. `prev` is the character before `text` ('' at the start of a block). Returns [text, last character]. */
export function curlyText(text, prev = '') {
  const units = text.replace(/&quot;|&#34;|&#x22;/gi, '"').replace(/&#39;|&#x27;|&apos;/gi, "'").match(/&[a-zA-Z0-9#]+;|[\s\S]/gu) ?? [];
  let out = '';
  units.forEach((u, i) => {
    const next = units[i + 1] ?? '';
    let r = u;
    if (u === '"') r = OPENERS.has(prev) ? '“' : '”';
    else if (u === "'") {
      if (isWord(prev)) r = '’'; // don't, the model's, closing after a word
      else if (OPENERS.has(prev)) r = /^\d$/.test(next) || (next !== '' && !isWord(next)) ? '’' : '‘'; // '90s keeps an apostrophe; otherwise it opens
      else r = '’'; // after punctuation: closing
    }
    out += r;
    prev = u.length > 1 ? (ENTITY_CHAR[u.toLowerCase()] ?? 'x') : r;
  });
  return [out, prev];
}
/** Plain-text convenience for one string. */
export const curly = (text) => curlyText(String(text))[0];

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
// elements whose text is kept exactly as written
const SKIP_TAGS = new Set(['head', 'script', 'style', 'pre', 'code', 'kbd', 'samp', 'svg', 'math', 'template', 'textarea', 'select', 'option']);
const SKIP_CLASS = /(^|\s)(mono|tok|bl|prompt|il-seg|mline|ev)(\s|$)/;
// a new block starts a new sentence context
const BLOCK = new Set(['address', 'article', 'aside', 'blockquote', 'body', 'br', 'button', 'caption', 'dd', 'details', 'dialog', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'label', 'li', 'main', 'nav', 'ol', 'p', 'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul']);

/** The same conversion for a whole HTML page. Only text between tags changes; tags, attributes and skipped elements are copied through. */
export function curlyHtml(html) {
  const lower = html.toLowerCase();
  let out = '', i = 0, prev = '', skipDepth = 0;
  const stack = [];
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    const text = html.slice(i, lt === -1 ? html.length : lt);
    if (text) { if (skipDepth) out += text; else { const [t, p] = curlyText(text, prev); out += t; prev = p; } }
    if (lt === -1) break;
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt); const end = e === -1 ? html.length : e + 3; out += html.slice(lt, end); i = end; continue; }
    const m = /^<\/?([a-zA-Z][a-zA-Z0-9-]*)|^<[!?]/.exec(html.slice(lt, lt + 40));
    if (!m) { out += '<'; i = lt + 1; prev = '<'; continue; } // a bare "<" in text
    // the end of the tag, ignoring ">" inside quoted attribute values
    let j = lt + 1, q = '';
    for (; j < html.length; j++) { const ch = html[j]; if (q) { if (ch === q) q = ''; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '>') break; }
    const tag = html.slice(lt, j + 1); out += tag; i = j + 1;
    if (!m[1]) continue; // doctype or processing instruction
    const name = m[1].toLowerCase();
    if (BLOCK.has(name)) prev = '';
    if (tag[1] === '/') {
      for (let k = stack.length - 1; k >= 0; k--) if (stack[k].name === name) { for (let x = stack.length - 1; x >= k; x--) if (stack[x].skip) skipDepth--; stack.length = k; break; }
    } else if (!VOID.has(name) && !tag.endsWith('/>')) {
      const cls = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(tag);
      const skip = SKIP_TAGS.has(name) || SKIP_CLASS.test(cls ? (cls[1] ?? cls[2]) : '') || /\sdata-verbatim(?=[\s=>])/.test(tag);
      stack.push({ name, skip }); if (skip) skipDepth++;
      if (RAW.has(name)) { const close = lower.indexOf('</' + name, i); const end = close === -1 ? html.length : close; out += html.slice(i, end); i = end; }
    }
  }
  return out;
}
