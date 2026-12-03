import { buildSearchIndex } from '@/lib/search';

export const dynamic = 'force-static';

export function GET(): Response {
  return Response.json(buildSearchIndex(), {
    headers: { 'Cache-Control': 'public, max-age=3600', 'X-Robots-Tag': 'noindex' },
  });
}
