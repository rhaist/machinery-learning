import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { ogPng } from '../../lib/og';
import { site, monthLabel, byPart } from '../../lib/data';
import { hints } from '../../lib/hints';

export async function getStaticPaths() {
  const chapters = await getCollection('chapters');
  const notes = await getCollection('notes');
  const parts = byPart(chapters as any[]);
  const kick = (id: string) => { const p = parts.find(p => p.chapters.some(x => x.c.id === id)); if (!p) return 'Optional reading'; const num = p.chapters.find(x => x.c.id === id)!.num; return `${parts.length > 1 ? p.title.split(':')[0] + ' · ' : ''}Chapter ${num} of ${p.chapters[p.chapters.length - 1].num}`; };
  const pages = [
    { slug: 'home', kicker: '', title: 'How AI like ChatGPT works, updated every month', summary: site.tagline + '. Interactive and in plain language.' },
    { slug: 'book', kicker: 'The book', title: 'The guide as a book, a new edition every month', summary: 'Free as a PDF and an EPUB, for e-readers, tablets and print.' },
    { slug: 'radar', kicker: 'Frontier radar', title: 'Where AI research stands this month', summary: 'From research to emerging to shipping, reviewed monthly. History is never rewritten.' },
    ...chapters.map(c => ({ slug: `learn-${c.id}`, kicker: kick(c.id), title: c.data.title, summary: c.data.summary, hint: hints[c.id] })),
    ...notes.map(x => ({ slug: `notes-${x.id}`, kicker: `Field notes · ${monthLabel(x.data.month)}`, title: x.data.title, summary: x.data.summary })),
  ];
  return pages.map(p => ({ params: { slug: p.slug }, props: p }));
}

export const GET: APIRoute = async ({ props }) => {
  const p = props as { kicker: string; title: string; summary: string; hint?: string };
  const png = await ogPng({ ...p, footer: site.domain });
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
