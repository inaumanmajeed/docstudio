import rehypeShiki from '@shikijs/rehype';
import type { Element, Root, RootContent } from 'hast';
import { join } from 'node:path';
import { toString } from 'hast-util-to-string';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import sharp from 'sharp';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

export interface Heading {
  readonly depth: 2 | 3;
  readonly id: string;
  readonly text: string;
}

export interface RenderedMarkdown {
  readonly html: string;
  readonly headings: readonly Heading[];
  readonly text: string;
}

export interface MarkdownOptions {
  readonly resolveArticle?: (id: string) => string | undefined;
}

function codeTitle(meta: unknown): string | undefined {
  if (typeof meta !== 'string') return undefined;
  const match = /title="([^"]+)"/.exec(meta);
  return match?.[1];
}

function frameFor(pre: Element, title: string | undefined): Element {
  const header: Element = {
    type: 'element',
    tagName: 'div',
    properties: { className: ['code-bar'] },
    children: [
      {
        type: 'element',
        tagName: 'span',
        properties: { className: ['code-title'] },
        children: title === undefined ? [] : [{ type: 'text', value: title }],
      },
      {
        type: 'element',
        tagName: 'button',
        properties: { type: 'button', className: ['code-copy'], 'data-copy': 'true' },
        children: [{ type: 'text', value: 'Copy' }],
      },
    ],
  };
  return {
    type: 'element',
    tagName: 'div',
    properties: { className: ['code-frame'] },
    children: [header, pre],
  };
}

function rehypeCodeFrame() {
  return (tree: Root): void => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'pre' || parent === undefined || index === undefined) return;
      const code = node.children.find(
        (child): child is Element => child.type === 'element' && child.tagName === 'code',
      );
      const meta: unknown = code?.data !== undefined ? Reflect.get(code.data, 'meta') : undefined;
      const replacement: RootContent = frameFor(node, codeTitle(meta));
      parent.children[index] = replacement;
      return 'skip';
    });
  };
}

function isSafeHref(href: string): boolean {
  if (href.startsWith('#') || href.startsWith('/')) return true;
  return /^(https?:|mailto:)/i.test(href);
}

function rehypeLinks(options: MarkdownOptions) {
  return (tree: Root): void => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'a' || parent === undefined || index === undefined) return;
      const href = node.properties.href;
      if (typeof href !== 'string') return;
      if (href.startsWith('article:')) {
        const target = options.resolveArticle?.(href.slice('article:'.length));
        if (target === undefined) {
          parent.children.splice(index, 1, ...node.children);
          return index;
        }
        node.properties.href = target;
        return;
      }
      if (!isSafeHref(href)) {
        parent.children.splice(index, 1, ...node.children);
        return index;
      }
      if (/^https?:/i.test(href)) node.properties.rel = ['noopener', 'noreferrer'];
    });
  };
}

function rehypeImages() {
  return async (tree: Root): Promise<void> => {
    const images: Element[] = [];
    visit(tree, 'element', (node) => {
      if (node.tagName === 'img') images.push(node);
    });
    for (const image of images) {
      const original = image.properties.src;
      if (typeof original === 'string' && original.startsWith('asset:')) {
        image.properties.src = `/docs-assets/${original.slice('asset:'.length).replace(/\.png$/, '')}.webp`;
      }
      const src = image.properties.src;
      if (typeof src !== 'string' || !src.startsWith('/')) continue;
      const meta = await sharp(join(process.cwd(), 'public', src)).metadata();
      image.properties.width = meta.width;
      image.properties.height = meta.height;
      image.properties.loading = 'lazy';
      image.properties.decoding = 'async';
    }
  };
}

function collectHeadings(sink: Heading[]) {
  return (tree: Root): void => {
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'h2' && node.tagName !== 'h3') return;
      const id = node.properties.id;
      if (typeof id !== 'string') return;
      sink.push({ depth: node.tagName === 'h2' ? 2 : 3, id, text: toString(node) });
    });
  };
}

function stripContainers(source: string): string {
  return source
    .split('\n')
    .filter((line) => !/^:::\w*\s*$/.test(line.trim()))
    .join('\n');
}

const cache = new Map<string, RenderedMarkdown>();

export async function renderMarkdown(
  source: string,
  options: MarkdownOptions = {},
): Promise<RenderedMarkdown> {
  const key = source;
  const cached = options.resolveArticle === undefined ? cache.get(key) : undefined;
  if (cached !== undefined) return cached;
  const headings: Heading[] = [];
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypeCodeFrame)
    .use(rehypeShiki, {
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
      fallbackLanguage: 'text',
    })
    .use(rehypeLinks, options)
    .use(rehypeImages)
    .use(collectHeadings, headings)
    .use(rehypeStringify)
    .process(stripContainers(source));
  const html = String(file);
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const rendered: RenderedMarkdown = { html, headings, text };
  if (options.resolveArticle === undefined) cache.set(key, rendered);
  return rendered;
}

export interface Frontmatter {
  readonly data: Readonly<Record<string, string>>;
  readonly body: string;
}

export function parseFrontmatter(source: string): Frontmatter {
  if (!source.startsWith('---\n')) return { data: {}, body: source };
  const end = source.indexOf('\n---\n', 4);
  if (end === -1) return { data: {}, body: source };
  const data: Record<string, string> = {};
  for (const line of source.slice(4, end).split('\n')) {
    const separator = line.indexOf(':');
    if (separator === -1) continue;
    data[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
  return { data, body: source.slice(end + 5) };
}
