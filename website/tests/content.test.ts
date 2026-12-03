import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderDocument } from 'docstudio';
import { describe, expect, it } from 'vitest';
import { getAllDocs, getArticles, getFeatures, getNav, resolveArticle } from '@/lib/content';
import { EXAMPLES, exampleSource } from '@/lib/examples';
import { renderMarkdown } from '@/lib/markdown';
import { SITE } from '@/lib/site';
import { HOME_RENDER, HOME_TEMPLATE } from '@/lib/snippets';

const EM_DASH = String.fromCharCode(0x2014);

function everyPage() {
  return [
    ...getAllDocs().map((doc) => ({
      url: doc.url,
      title: doc.title,
      description: doc.description,
      body: doc.body,
    })),
    ...getFeatures().map((item) => ({
      url: item.url,
      title: item.title,
      description: item.description,
      body: item.body,
    })),
    ...getArticles().map((item) => ({
      url: item.url,
      title: item.title,
      description: item.description,
      body: item.body,
    })),
    ...EXAMPLES.map((item) => ({
      url: `/examples/${item.slug}`,
      title: `${item.title} template example`,
      description: item.description,
      body: '',
    })),
  ];
}

describe('content integrity', () => {
  it('gives every page a unique title and a unique description of a sensible length', () => {
    const pages = everyPage();
    expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.description)).size).toBe(pages.length);
    for (const page of pages) {
      expect(page.description.length, page.url).toBeGreaterThanOrEqual(60);
      expect(page.description.length, page.url).toBeLessThanOrEqual(175);
      expect(page.title.length, page.url).toBeLessThanOrEqual(75);
    }
  });

  it('has no em dash and no placeholder text in any page', () => {
    for (const page of everyPage()) {
      expect(page.body.includes(EM_DASH), page.url).toBe(false);
      expect(page.description.includes(EM_DASH), page.url).toBe(false);
      expect(/lorem ipsum|TODO|TBD/i.test(page.body), page.url).toBe(false);
    }
  });

  it('only links to documentation, feature, article and example pages that exist', () => {
    const known = new Set([
      ...everyPage().map((page) => page.url),
      '/',
      '/docs',
      '/features',
      '/examples',
      '/articles',
      '/privacy',
    ]);
    for (const page of everyPage()) {
      for (const match of page.body.matchAll(/\]\((\/[^)#\s]*)/g)) {
        const target = match[1] ?? '';
        if (/^\/(screenshots|examples|docs-assets)\/.*\.(webp|png)$/.test(target)) continue;
        expect(known.has(target), `${page.url} links to ${target}`).toBe(true);
      }
    }
  });

  it('puts every documentation page in the navigation exactly once', () => {
    const urls = getNav().flatMap((section) =>
      section.groups.flatMap((group) => group.links.map((link) => link.url)),
    );
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.sort()).toEqual(
      getAllDocs()
        .map((doc) => doc.url)
        .sort(),
    );
  });

  it('resolves imported article links and drops links to skipped articles', async () => {
    expect(resolveArticle('guide-rtl')).toBe('/docs/designer-guide/guide-rtl');
    const rendered = await renderMarkdown('[a](article:guide-rtl) [b](article:does-not-exist)', {
      resolveArticle,
    });
    expect(rendered.html).toContain('href="/docs/designer-guide/guide-rtl"');
    expect(rendered.html).not.toContain('does-not-exist');
  });

  it('matches the released package version', () => {
    const installed: unknown = JSON.parse(
      readFileSync(join(process.cwd(), 'node_modules', 'docstudio', 'package.json'), 'utf8'),
    );
    expect(
      typeof installed === 'object' && installed !== null
        ? Reflect.get(installed, 'version')
        : undefined,
    ).toBe(SITE.version);
  });
});

describe('markdown safety', () => {
  it('never emits raw html or script from content', async () => {
    const rendered = await renderMarkdown(
      '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\ntext',
    );
    expect(rendered.html).not.toContain('<script');
    expect(rendered.html).not.toContain('onerror');
  });

  it('removes dangerous link targets and marks external links', async () => {
    const rendered = await renderMarkdown('[bad](javascript:alert(1)) [ok](https://example.org)');
    expect(rendered.html).not.toContain('javascript:');
    expect(rendered.html).toContain('rel="noopener noreferrer"');
  });

  it('adds ids, a table of contents and a copy button to code blocks', async () => {
    const rendered = await renderMarkdown('## Title here\n\n```ts title="a.ts"\nconst a = 1;\n```');
    expect(rendered.headings).toEqual([{ depth: 2, id: 'title-here', text: 'Title here' }]);
    expect(rendered.html).toContain('data-copy');
    expect(rendered.html).toContain('a.ts');
  });
});

describe('examples are real and compatible with the published package', () => {
  for (const example of EXAMPLES) {
    it(`${example.slug} renders with no diagnostics`, () => {
      const source = exampleSource(example.slug);
      const result = renderDocument(JSON.parse(source.template), JSON.parse(source.data), {
        target: 'print',
      });
      expect(result.diagnostics).toEqual([]);
      expect(result.ok).toBe(true);
      expect(result.html.length).toBeGreaterThan(500);
    });
  }

  it('renders the homepage snippet', () => {
    const data = {
      number: 'INV-1042',
      items: [
        { name: 'Design review', qty: 2, price: 120 },
        { name: 'Template setup', qty: 1, price: 480 },
      ],
    };
    const result = renderDocument(JSON.parse(HOME_TEMPLATE), data, { target: 'print' });
    expect(result.ok).toBe(true);
    expect(result.html).toContain('INV-1042');
    expect(result.html).toContain('240');
    expect(result.html).toContain('480');
    expect(HOME_RENDER).toContain("renderDocument(template, data, { target: 'print' })");
  });
});
