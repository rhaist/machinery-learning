// An index for AI tools (llmstxt.org): what the guide is, the full text as one Markdown file, and every chapter.
// Google says it does not use llms.txt; it is here for agents and chat tools that read it. Text comes from site.yaml
// and the chapters' front matter, so it changes with them.
import { getCollection } from 'astro:content';
import { site, byPart, extrasOf, monthLabel } from '../lib/data';
export async function GET({ site: origin }: { site: URL }) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const url = (p: string) => new URL(base + p, origin).href;
  const chapters = (await getCollection('chapters')).sort((a, b) => a.data.order - b.data.order);
  const notes = (await getCollection('notes')).sort((a, b) => b.data.month.localeCompare(a.data.month));
  const latest = notes[0];
  const line = (title: string, path: string, summary: string) => `- [${title}](${url(path)}): ${summary}`;
  const parts = byPart(chapters).map(p => [
    `## ${p.title}`, '',
    ...p.chapters.map(({ c }) => line(c.data.title, `/learn/${c.id}/`, c.data.summary)),
    ...extrasOf(chapters as any[], p.id).map((x: any) => line(`${x.data.title} (optional)`, `/learn/${x.id}/`, x.data.summary)),
    '',
  ].join('\n'));
  const body = [
    `# ${site.name}`, '',
    `> ${site.headline}, explained in plain language: language models, agents and AI security, for readers without a technical background. Updated every month.`, '',
    `Every fact that can go out of date carries its sources and the month it was last checked; the Sources page lists them all. Text, diagrams and data are under CC BY-SA 4.0: reuse them with attribution to ${site.name} (${url('/')}) under the same licence.`, '',
    '## Full text', '',
    line('The whole guide as one Markdown file', '/downloads/machinery-learning.md', `every chapter with its sources as numbered notes, the quiz answers and the glossary${latest ? `; the ${monthLabel(latest.data.month)} edition` : ''}`),
    '',
    ...parts,
    '## Optional', '',
    ...(latest ? [line('Field notes', `/notes/${latest.id}/`, `what changed in the field and in the guide, ${monthLabel(latest.data.month)}`)] : []),
    line('Frontier radar', '/radar/', 'research directions the guide follows, and whether they are shipping, emerging or still in research'),
    line('Glossary', '/glossary/', 'every term the guide uses, in one or two sentences'),
    line('Sources', '/sources/', 'every checked fact with its sources and the date it was last checked'),
    line('References', '/references.bib', 'BibTeX for every cited paper'),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
