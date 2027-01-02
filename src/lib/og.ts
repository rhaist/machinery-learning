// Renders 1200x630 social preview cards at build time (satori -> SVG -> PNG via resvg).
// Same identity as the site (DESIGN.md): dark ground, the block mark, one text face, and a voxel scene where the page has one.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { site } from './data';
import { mark, painted } from './mark';
import { paintedScene } from './voxel.mjs';
import { curly } from './typography.mjs';

const font = (pkg: string, file: string) => fs.readFileSync(path.resolve('node_modules/@fontsource', pkg, 'files', file));
const fonts = [
  { name: 'Sans', data: font('instrument-sans', 'instrument-sans-latin-400-normal.woff2'), weight: 400 as const, style: 'normal' as const },
  { name: 'Sans', data: font('instrument-sans', 'instrument-sans-latin-500-normal.woff2'), weight: 500 as const, style: 'normal' as const },
  { name: 'Sans', data: font('instrument-sans', 'instrument-sans-latin-600-normal.woff2'), weight: 600 as const, style: 'normal' as const },
];
// Dark-theme values from the token block in global.css.
const C = { bg: '#0d1014', ink: '#e6e8ea', mut: '#9ba2a9', line: '#262c34', amber: '#f5b544' };
const BLOCKS = { b: '#7d8bff', y: '#f5b544' };
const img = (inner: string, w: number, h: number, c = BLOCKS) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${painted(inner, c)}</svg>`).toString('base64');
const MARK = img(mark, 32, 32);
const MARK_PX = 44;
const MARK_INSET = (4 / 32) * MARK_PX; // the mark's blocks start 4 units into its 32-unit frame (mark.ts); pull it onto the text edge

const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } });
export async function ogPng({ kicker, title, summary, footer, art }: { kicker: string; title: string; summary: string; footer: string; art?: string }) {
  [kicker, title, summary] = [kicker, title, summary].map(curly);
  const scene = art ? paintedScene(art, 'dark') : null, fit = scene ? Math.min(510 / scene.w, 430 / scene.h) : 0; // the scene fills a 510 x 430 field on the right
  const content = h('div', { position: 'absolute', left: 80, top: 64, width: 1040, height: 502, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }, [
    h('div', { display: 'flex', alignItems: 'center', fontWeight: 600, fontSize: 28, letterSpacing: -0.3 }, [
      { type: 'img', props: { src: MARK, width: MARK_PX, height: MARK_PX, style: { marginLeft: -MARK_INSET, marginRight: 16 } } },
      site.name,
    ]),
    h('div', { display: 'flex', flexDirection: 'column', width: scene ? 520 : 1040 }, [
      ...(kicker ? [h('div', { fontWeight: 500, fontSize: 24, color: C.amber, marginBottom: 20 }, kicker)] : []),
      // large type sits about 2px further in than the smaller lines (its letters' side bearing grows with size)
      h('div', { fontWeight: 500, fontSize: scene ? (title.length > 48 ? 42 : 48) : (title.length > 48 ? 60 : 74), lineHeight: 1.05, textWrap: 'balance', letterSpacing: scene ? -1.2 : -2, marginLeft: -2, marginBottom: 22 }, title),
      h('div', { fontSize: scene ? 22 : 28, lineHeight: 1.4, color: C.mut, maxWidth: 960 }, summary),
    ]),
    h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: `1px solid ${C.line}`, paddingTop: 18, fontSize: 20, color: C.mut }, [
      h('div', {}, site.tagline),
      h('div', {}, footer),
    ]),
  ]);
  const tree = h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', backgroundColor: C.bg, color: C.ink, fontFamily: 'Sans' }, [
    ...(scene ? [{ type: 'img', props: { src: 'data:image/svg+xml;base64,' + Buffer.from(scene.svg).toString('base64'), width: scene.w * fit, height: scene.h * fit, style: { position: 'absolute', left: 865 - scene.w * fit / 2, top: 290 - scene.h * fit / 2 } } }] : []),
    content,
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

// Brand files (DESIGN.md › Signatures), generated from the one mark in mark.ts so no copy can drift:
// /favicon.svg, /apple-touch-icon.png and the files under /brand/.
const LIGHT = { b: '#3a49c9', y: '#f0a71f' };
const INK = { light: '#15171a', dark: '#e6e8ea' };
const mono = (c: string) => ({ b: c, y: c });
// pad: units of ground around the 32-unit frame (the app icon and avatar need breathing room)
const markSvg = (c: typeof LIGHT, ground = '', pad = 0, blocks = mark) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${32 + 2 * pad} ${32 + 2 * pad}">` +
  (ground ? `<rect x="${-pad}" y="${-pad}" width="${32 + 2 * pad}" height="${32 + 2 * pad}" fill="${ground}"/>` : '') + painted(blocks, c) + '</svg>';
const png = (svg: string, width: number) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();

// The lockup: mark and wordmark, in the header's proportions (mark 1.9x the type size, gap 0.36x the mark,
// the mark's 4-unit inset pulled onto the text edge), centred so the space left and right is equal.
async function lockup(ink: string, c: typeof LIGHT) {
  const M = 160;
  const tree = h('div', { width: 1040, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: ink, fontFamily: 'Sans', fontWeight: 600, fontSize: 84, letterSpacing: -1 }, [
    { type: 'img', props: { src: img(mark, 32, 32, c), width: M, height: M, style: { marginLeft: -(4 / 32) * M, marginRight: 0.36 * M } } },
    site.name,
  ]);
  return png(await satori(tree as any, { width: 1040, height: 220, fonts }), 1040);
}

export const BRAND_FILES = ['mark.svg', 'mark-dark.svg', 'mark-mono.svg', 'lockup.png', 'lockup-dark.png', 'avatar.png'] as const;
export async function brandFile(name: string): Promise<{ body: string | Uint8Array<ArrayBuffer>; type: string }> {
  const svg = (body: string) => ({ body, type: 'image/svg+xml' });
  const pic = (body: Buffer) => ({ body: new Uint8Array(body), type: 'image/png' });
  switch (name) {
    case 'favicon.svg': return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>.h-b{fill:${LIGHT.b}}.h-y{fill:${LIGHT.y}}@media(prefers-color-scheme:dark){.h-b{fill:${BLOCKS.b}}.h-y{fill:${BLOCKS.y}}}</style>${mark}</svg>`);
    case 'apple-touch-icon.png': return pic(png(markSvg(LIGHT, '#fafaf9', 4), 180));
    case 'mark.svg': return svg(markSvg(LIGHT));
    case 'mark-dark.svg': return svg(markSvg(BLOCKS));
    case 'mark-mono.svg': return svg(markSvg(mono(INK.light), '', 0, mark.replace(/class="h-y"/, '$& fill-opacity="0.5"')));
    case 'lockup.png': return pic(await lockup(INK.light, LIGHT));
    case 'lockup-dark.png': return pic(await lockup(INK.dark, BLOCKS));
    case 'avatar.png': return pic(png(markSvg(BLOCKS, C.bg, 7), 512));
  }
  throw new Error(`unknown brand file ${name}`);
}
