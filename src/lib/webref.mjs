// Web sources: research/references/web.json holds, per source address, the title, the bylined authors and the
// publication date of the page. `how` says how they were obtained: "page text" (read from the visible page and confirmed
// there by a check in the page), "by eye" (read from the page and confirmed by the maintainer) or "tags" (the page's own
// meta tags). This module reads the file and formats references.
import fs from 'node:fs';

export const readWeb = (path = 'research/references/web.json') => (fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')) : {});

// Safe in text and inside a quoted attribute.
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
/** 2026-11-23 as "Nov. 23, 2026", IEEE's date form. */
export const ieeeDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? '')); return m ? `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}` : ''; };
/** Host name of a link, without "www."; the text itself if it is not a link. */
export const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

/**
 * One web reference in IEEE's form for web pages, as HTML:
 * Authors. “Title.” Website. Published date, when known. Accessed: date. [Online]. Available: address
 * Names are printed in full, as the page prints them: shortening them to initials would mean guessing which part of a
 * name is the family name. The website is named by its host. More than six authors: the first, then "et al.".
 */
export function formatWebReference(rec, url, accessed) {
  const a = rec.authors ?? [];
  const who = a.length > 6 ? `${esc(a[0])} <i>et al.</i>` : a.length > 1 ? `${a.slice(0, -1).map(esc).join(', ')}${a.length > 2 ? ',' : ''} and ${esc(a.at(-1))}` : a.map(esc).join('');
  const title = rec.title.replace(/[.\s]+$/, '');
  const end = /[?!]$/.test(title) ? '' : '.';
  const when = ieeeDate(accessed), pub = rec.published ? ieeeDate(rec.published) : '';
  return `${who ? who + (/\.$/.test(who) || who.endsWith('</i>') ? ' ' : '. ') : ''}“${esc(title)}${end}” ${esc(hostOf(url))}.${pub ? ` ${pub}.` : ''}${when ? ` Accessed: ${when}.` : ''} [Online]. Available: ${/^https?:\/\//i.test(url) ? `<a href="${esc(url)}">${esc(url)}</a>` : esc(url)}`;
}
