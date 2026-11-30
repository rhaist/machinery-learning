// Small helpers shared by site.js and demos.js.
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// Escape text before it goes into HTML or an attribute. Data from the page (JSON, headings) is never trusted as markup.
export const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// localStorage that never throws (private windows, blocked storage); values are stored as JSON
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
