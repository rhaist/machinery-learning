// Small helpers shared by site.js, demos.js and the components that render demo markup at build time.
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// Escape text before it goes into HTML or an attribute. Data from the page (JSON, headings) is never trusted as markup.
export const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// localStorage that never throws (private windows, blocked storage); values are stored as JSON
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
// token chips and probabilities as the demos show them
const HUES = ['var(--b)', 'var(--t)', 'var(--y)', 'var(--r)'];
export const vis = s => esc(s).replace(/ /g, '·').replace(/\n/g, '↵');
// a token that is only part of a character decodes to U+FFFD; show it as a byte fragment
export const frag = t => t[0].includes('\uFFFD');
export const chips = ts => ts.map((t, i) => `<span class="tok${frag(t) ? ' raw' : ''}" style="--h:${HUES[i % 4]}">${frag(t) ? 'byte' : vis(t[0])}<small>${Number(t[1]) || 0}</small></span>`).join('');
export const pct = p => p < 0.001 ? '<0.1%' : (p * 100).toFixed(1) + '%';
