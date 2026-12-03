import type { MetadataRoute } from 'next';
import { IS_DOMAIN_CONFIGURED, absoluteUrl } from '@/lib/site';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  if (!IS_DOMAIN_CONFIGURED) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/search-index.json'] },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
