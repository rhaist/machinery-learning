import type { APIRoute } from 'astro';
import fs from 'node:fs';

// The bibliography as a download: the BibTeX entries as the DOI registries supplied them, with marked corrections.
export const GET: APIRoute = () => {
  const supplied = fs.readFileSync('research/references/supplied.bib', 'utf8');
  const head = '% Machinery Learning: scientific sources, as BibTeX.\n% Each entry is what the DOI registry (DataCite for arXiv, Crossref for journals and proceedings) returned for the DOI named above it.\n% Where an entry had an error that could be verified against the paper, it is corrected, and a line starting with "% corrected:" says what was changed.\n\n';
  return new Response(head + supplied, { headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' } });
};
