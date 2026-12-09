import type { APIRoute } from 'astro';
import { brandFile } from '../lib/og';

export const GET: APIRoute = async () => {
  const f = await brandFile('apple-touch-icon.png');
  return new Response(f.body, { headers: { 'Content-Type': f.type } });
};
