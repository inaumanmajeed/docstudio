import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(origin: string | undefined) {
  vi.resetModules();
  if (origin === undefined) vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
  else vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);
  const site = await import('@/lib/site');
  const seo = await import('@/lib/seo');
  const sitemap = await import('@/app/sitemap');
  const robots = await import('@/app/robots');
  return { site, seo, sitemap, robots };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('site origin', () => {
  it('uses a reserved placeholder and is not indexable when no domain is configured', async () => {
    const { site } = await load(undefined);
    expect(site.IS_DOMAIN_CONFIGURED).toBe(false);
    expect(site.SITE_ORIGIN).toBe('https://docstudio.example');
  });

  it('normalizes a configured origin and drops paths and trailing slashes', async () => {
    const { site } = await load('https://www.example.org/ignored/path/');
    expect(site.IS_DOMAIN_CONFIGURED).toBe(true);
    expect(site.SITE_ORIGIN).toBe('https://www.example.org');
    expect(site.absoluteUrl('/')).toBe('https://www.example.org');
    expect(site.absoluteUrl('/docs/')).toBe('https://www.example.org/docs');
  });
});

describe('page metadata', () => {
  it('sets canonical, open graph and twitter data and allows indexing when configured', async () => {
    const { seo } = await load('https://docs.example.org');
    const meta = seo.pageMetadata({
      title: 'Tables',
      description: 'About tables',
      path: '/features/tables',
    });
    expect(meta.alternates?.canonical).toBe('https://docs.example.org/features/tables');
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(meta.openGraph?.url).toBe('https://docs.example.org/features/tables');
    expect(
      meta.twitter === null || meta.twitter === undefined
        ? undefined
        : Reflect.get(meta.twitter, 'card'),
    ).toBe('summary_large_image');
  });

  it('marks every page noindex while the domain is a placeholder', async () => {
    const { seo } = await load(undefined);
    const meta = seo.pageMetadata({
      title: 'Tables',
      description: 'About tables',
      path: '/features/tables',
    });
    expect(meta.robots).toMatchObject({ index: false, follow: false });
  });

  it('honors an explicit noindex even when configured', async () => {
    const { seo } = await load('https://docs.example.org');
    const meta = seo.pageMetadata({ title: 'x', description: 'y', path: '/x', noindex: true });
    expect(meta.robots).toMatchObject({ index: false });
  });
});

describe('structured data', () => {
  it('builds a valid breadcrumb list with absolute urls and positions', async () => {
    const { seo } = await load('https://docs.example.org');
    const ld = seo.breadcrumbLd([
      { name: 'Home', path: '/' },
      { name: 'Docs', path: '/docs' },
    ]);
    expect(ld['@type']).toBe('BreadcrumbList');
    expect(ld.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://docs.example.org' },
      { '@type': 'ListItem', position: 2, name: 'Docs', item: 'https://docs.example.org/docs' },
    ]);
  });

  it('never invents ratings, reviews, prices or addresses', async () => {
    const { seo } = await load('https://docs.example.org');
    const text = JSON.stringify([seo.softwareLd(), seo.organizationLd(), seo.websiteLd()]);
    for (const forbidden of [
      'aggregateRating',
      'review',
      'offers',
      'price',
      'address',
      'telephone',
    ]) {
      expect(text).not.toContain(forbidden);
    }
  });

  it('reports the version of the released package', async () => {
    const { seo, site } = await load('https://docs.example.org');
    expect(seo.softwareLd().softwareVersion).toBe(site.SITE.version);
  });

  it('omits dateModified when no real date is known', async () => {
    const { seo } = await load('https://docs.example.org');
    const ld = seo.articleLd({
      headline: 'h',
      description: 'd',
      path: '/p',
      updated: '',
      kind: 'TechArticle',
    });
    expect(ld).not.toHaveProperty('dateModified');
  });

  it('escapes angle brackets so JSON-LD cannot close its script tag', async () => {
    const { seo } = await load('https://docs.example.org');
    expect(seo.serializeLd({ name: '</script><script>alert(1)</script>' })).not.toContain('<');
  });
});

describe('sitemap and robots', () => {
  it('lists only canonical absolute urls without duplicates, queries or trailing slashes', async () => {
    const { sitemap } = await load('https://docs.example.org');
    const urls = sitemap.default().map((entry) => entry.url);
    expect(urls.length).toBeGreaterThan(100);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) {
      expect(url.startsWith('https://docs.example.org')).toBe(true);
      expect(url).not.toMatch(/[?#]/);
      expect(url.endsWith('/')).toBe(false);
    }
    expect(urls).toContain('https://docs.example.org/features/visual-designer');
    expect(urls).toContain('https://docs.example.org/docs/api/root');
  });

  it('is empty while the domain is a placeholder', async () => {
    const { sitemap } = await load(undefined);
    expect(sitemap.default()).toEqual([]);
  });

  it('allows crawling and names the sitemap when configured', async () => {
    const { robots } = await load('https://docs.example.org');
    const result = robots.default();
    expect(result.sitemap).toBe('https://docs.example.org/sitemap.xml');
    expect(JSON.stringify(result.rules)).toContain('"allow":"/"');
  });

  it('blocks everything while the domain is a placeholder', async () => {
    const { robots } = await load(undefined);
    expect(robots.default().rules).toEqual({ userAgent: '*', disallow: '/' });
    expect(robots.default().sitemap).toBeUndefined();
  });
});
