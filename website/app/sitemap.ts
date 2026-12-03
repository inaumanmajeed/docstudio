import type { MetadataRoute } from 'next';
import { getAllDocs, getArticles, getFeatures } from '@/lib/content';
import { EXAMPLES } from '@/lib/examples';
import { IS_DOMAIN_CONFIGURED, absoluteUrl } from '@/lib/site';

export const dynamic = 'force-static';

function entry(path: string, updated?: string): MetadataRoute.Sitemap[number] {
  return updated === undefined || updated === ''
    ? { url: absoluteUrl(path) }
    : { url: absoluteUrl(path), lastModified: updated };
}

export function sitemapPaths(): readonly { readonly path: string; readonly updated?: string }[] {
  const pages: { path: string; updated?: string }[] = [
    { path: '/' },
    { path: '/features' },
    { path: '/examples' },
    { path: '/docs' },
    { path: '/articles' },
    { path: '/privacy' },
  ];
  for (const feature of getFeatures()) pages.push({ path: feature.url, updated: feature.updated });
  for (const example of EXAMPLES) pages.push({ path: `/examples/${example.slug}` });
  for (const doc of getAllDocs()) {
    pages.push(
      doc.updated === undefined ? { path: doc.url } : { path: doc.url, updated: doc.updated },
    );
  }
  for (const article of getArticles()) pages.push({ path: article.url, updated: article.updated });
  return pages;
}

export default function sitemap(): MetadataRoute.Sitemap {
  if (!IS_DOMAIN_CONFIGURED) return [];
  return sitemapPaths().map((page) => entry(page.path, page.updated));
}
