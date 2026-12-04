// The glossary as one cached file, fetched by the tooltip on first use instead of inlined in every page.
import { glossary } from '../lib/data';
export const GET = () => new Response(JSON.stringify(glossary), { headers: { 'Content-Type': 'application/json' } });
