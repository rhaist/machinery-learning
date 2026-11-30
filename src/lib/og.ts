// Renders 1200x630 social preview cards at build time (satori -> SVG -> PNG via resvg).
// Same identity as the site (DESIGN.md): dark ground, the block mark, one text face, and the chapter's header hint where there is one.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { site } from './data';
import { mark, painted } from './hints';
import { curly } from './typography.mjs';

const font = (pkg: string, file: string) => fs.readFileSync(path.resolve('node_modules/@fontsource', pkg, 'files', file));
const fonts = [
  { name: 'Sans', data: font('instrument-sans', 'instrument-sans-latin-400-normal.woff'), weight: 400 as const, style: 'normal' as const },
  { name: 'Sans', data: font('instrument-sans', 'instrument-sans-latin-500-normal.woff'), weight: 500 as const, style: 'normal' as const },
  { name: 'Sans', data: font('instrument-sans', 'instrument-sans-latin-600-normal.woff'), weight: 600 as const, style: 'normal' as const },
];
// Dark-theme values from the token block in global.css.
const C = { bg: '#0d1014', ink: '#e6e8ea', mut: '#9ba2a9', line: '#262c34', amber: '#f5b544' };
const BLOCKS = { b: '#7d8bff', y: '#f5b544', r: '#ff6b57', n: '#3d4651' };
const img = (inner: string, w: number, h: number) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${painted(inner, BLOCKS)}</svg>`).toString('base64');
const MARK = img(mark, 32, 32);
const MARK_PX = 44;
const MARK_INSET = (4 / 32) * MARK_PX; // the mark's blocks start 4 units into its 32-unit frame (hints.ts); pull it onto the text edge

const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } });
export async function ogPng({ kicker, title, summary, footer, hint }: { kicker: string; title: string; summary: string; footer: string; hint?: string }) {
  [kicker, title, summary] = [kicker, title, summary].map(curly);
  const content = h('div', { position: 'absolute', left: 80, top: 64, width: 1040, height: 502, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }, [
    h('div', { display: 'flex', alignItems: 'center', fontWeight: 600, fontSize: 28, letterSpacing: -0.3 }, [
      { type: 'img', props: { src: MARK, width: MARK_PX, height: MARK_PX, style: { marginLeft: -MARK_INSET, marginRight: 16 } } },
      site.name,
    ]),
    h('div', { display: 'flex', flexDirection: 'column' }, [
      ...(hint ? [{ type: 'img', props: { src: img(hint, 640, 88), width: 400, height: 55, style: { marginBottom: 28 } } }] : []),
      ...(kicker ? [h('div', { fontWeight: 500, fontSize: 24, color: C.amber, marginBottom: 20 }, kicker)] : []),
      // large type sits about 2px further in than the smaller lines (its letters' side bearing grows with size)
      h('div', { fontWeight: 500, fontSize: title.length > 48 ? (hint ? 54 : 60) : (hint ? 66 : 74), lineHeight: 1.05, letterSpacing: -2, marginLeft: -2, marginBottom: 22 }, title),
      h('div', { fontSize: hint ? 26 : 28, lineHeight: 1.4, color: C.mut, maxWidth: 960 }, summary),
    ]),
    h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: `1px solid ${C.line}`, paddingTop: 18, fontSize: 20, color: C.mut }, [
      h('div', {}, 'A living field guide, updated monthly'),
      h('div', {}, footer),
    ]),
  ]);
  const tree = h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', backgroundColor: C.bg, color: C.ink, fontFamily: 'Sans' }, [content]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
