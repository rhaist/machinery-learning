import type { APIRoute } from 'astro';
import { BRAND_FILES, brandFile } from '../../lib/og';

export const getStaticPaths = () => BRAND_FILES.map(file => ({ params: { file } }));
export const GET: APIRoute = async ({ params }) => {
  const f = await brandFile(params.file!);
  return new Response(f.body, { headers: { 'Content-Type': f.type } });
};
