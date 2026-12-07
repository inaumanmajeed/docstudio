import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, NODE_TYPES, compile, validateTemplate } from '../../src/core/index.js';
import { DEFAULT_NODE_FACTORIES } from '../../src/designer/index.js';
import { nodeFields } from '../../src/designer/schema-fields.js';
import { findAttribution, findEmDashes } from '../../scripts/policy/text-rules.js';
import { apiFile, extractApi, serialize } from '../../scripts/docs/extract-api.js';
import {
  includeSnippets,
  loadContent,
  loadSnippets,
} from '../../examples/host/src/docs-content.js';
import {
  blockText,
  parseMarkdown,
  type Block,
} from '../../examples/host/src/docs/markdown-parser.js';
import { neighbours, resolveRoute } from '../../examples/host/src/docs/routing.js';
import { buildIndex, search } from '../../examples/host/src/docs/search.js';

const root = join(import.meta.dirname, '..', '..');
const content = loadContent();
const articles = Object.values(content.articles);
const markdownFiles = (): string[] => {
  const found: string[] = [];
  const walk = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.md')) found.push(path);
    }
  };
  walk(join(root, 'docs', 'center'));
  return found;
};

function walkBlocks(blocks: readonly Block[], visit: (block: Block) => void): void {
  for (const block of blocks) {
    visit(block);
    if (block.t === 'quote' || block.t === 'callout') walkBlocks(block.c, visit);
    if (block.t === 'steps') for (const item of block.items) walkBlocks(item, visit);
    if (block.t === 'list') {
      for (const item of block.items) if (item.sub !== undefined) walkBlocks([item.sub], visit);
    }
  }
}

function inlineLinks(blocks: readonly Block[]): { href: string }[] {
  const links: { href: string }[] = [];
  const collect = (
    parts: readonly import('../../examples/host/src/docs/markdown-parser.js').Inline[],
  ): void => {
    for (const part of parts) {
      if (part.t === 'link') {
        links.push({ href: part.href });
        collect(part.c);
      } else if (part.t === 'strong' || part.t === 'em') collect(part.c);
      else if (part.t === 'img') links.push({ href: part.src });
    }
  };
  walkBlocks(blocks, (block) => {
    if (block.t === 'p' || block.t === 'h') collect(block.c);
    if (block.t === 'list') for (const item of block.items) collect(item.c);
    if (block.t === 'table')
      for (const row of [block.head, ...block.rows]) for (const cell of row) collect(cell);
  });
  return links;
}

describe('documentation manifest', () => {
  it('has exactly the three primary sections in order', () => {
    expect(content.sections.map((section) => section.id)).toEqual([
      'ui-architecture',
      'user-guide',
      'developer',
    ]);
    expect(content.sections.map((section) => section.title)).toEqual([
      'UI Architecture',
      'User Guide',
      'Developer Docs & API',
    ]);
  });

  it('has unique article ids, titles and a non-empty summary for every article', () => {
    const ids = articles.map((article) => article.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const article of articles) {
      expect(article.title.length, article.id).toBeGreaterThan(2);
      expect(article.summary.length, article.id).toBeGreaterThan(10);
      if (article.kind === 'markdown') expect(article.body.length, article.id).toBeGreaterThan(200);
    }
  });

  it('lists every article in a group of its section and every group has articles', () => {
    for (const section of content.sections) {
      for (const group of section.groups) {
        expect(group.articles.length, group.id).toBeGreaterThan(0);
        for (const id of group.articles) expect(content.articles[id]?.section).toBe(section.id);
      }
    }
  });

  it('has no markdown file in docs/center that the manifest does not use', () => {
    const used = new Set(
      articles.flatMap((article) =>
        article.source === undefined ? [] : [join(root, article.source)],
      ),
    );
    const unused = markdownFiles().filter((file) => !used.has(file));
    expect(unused).toEqual([]);
  });

  it('gives every article a previous or next neighbour in its section', () => {
    for (const article of articles) {
      const { previous, next } = neighbours(content, article);
      expect(previous !== undefined || next !== undefined, article.id).toBe(true);
    }
  });
});

describe('documentation content quality', () => {
  it('passes the repository text rules', () => {
    for (const file of markdownFiles()) {
      const text = readFileSync(file, 'utf8');
      expect(findEmDashes(text), file).toEqual([]);
      expect(findAttribution(text), file).toEqual([]);
      expect(text.includes('<!--'), file).toBe(false);
    }
  });

  it('resolves every internal link, image and included example', () => {
    const snippets = loadSnippets();
    for (const article of articles) {
      expect(() => includeSnippets(article.body, snippets), article.id).not.toThrow();
      const parsed = parseMarkdown(article.body);
      for (const link of inlineLinks(parsed.blocks)) {
        if (link.href.startsWith('article:')) {
          const id = link.href.slice('article:'.length).split('#')[0] ?? '';
          expect(content.articles[id], `${article.id} -> ${link.href}`).toBeDefined();
        } else if (link.href.startsWith('asset:')) {
          const file = link.href.slice('asset:'.length);
          expect(
            existsSync(join(root, 'docs', 'center', 'assets', file)),
            `${article.id} -> ${file}`,
          ).toBe(true);
        } else if (/^https?:\/\//.test(link.href) || link.href.startsWith('#')) {
          expect(link.href.length).toBeGreaterThan(1);
        } else {
          expect(
            content.fileToArticle[basename(link.href.split('#')[0] ?? '')],
            `${article.id} -> ${link.href}`,
          ).toBeDefined();
        }
      }
    }
  });

  it('has no empty sections and no placeholder wording', () => {
    for (const article of articles) {
      if (article.kind !== 'markdown') continue;
      const parsed = parseMarkdown(article.body);
      expect(
        /\b(TODO|TBD|lorem ipsum|coming soon|placeholder article)\b/i.test(article.body),
        article.id,
      ).toBe(false);
      const headings = parsed.blocks.flatMap((block, index) => (block.t === 'h' ? [index] : []));
      for (const index of headings) {
        const next = parsed.blocks[index + 1];
        expect(
          next !== undefined && next.t !== 'h' ? true : next?.t === 'h' && next.level > 2,
          `${article.id}: empty section`,
        ).toBe(true);
      }
    }
  });

  it('shows every referenced example file in at least one article', () => {
    const referenced = new Set(
      articles.flatMap((article) =>
        [
          ...readFileSync(join(root, article.source ?? 'package.json'), 'utf8').matchAll(
            /file=([\w-]+)/g,
          ),
        ].map((match) => match[1]),
      ),
    );
    const unused = Object.keys(content.snippets).filter((name) => !referenced.has(name));
    expect(unused).toEqual([]);
  });
});

describe('API reference coverage', () => {
  it('is generated from the current exports', () => {
    expect(readFileSync(apiFile(), 'utf8')).toBe(serialize(extractApi()));
  }, 120000);

  it('describes every exported function, constant and class', () => {
    for (const [module, symbols] of Object.entries(content.api)) {
      const notes = content.notes[module] ?? {};
      for (const symbol of symbols) {
        if (symbol.kind === 'interface' || symbol.kind === 'type') continue;
        expect(notes[symbol.name]?.purpose, `${module}.${symbol.name}`).toBeTruthy();
      }
    }
  });

  it('has no note for a symbol that no longer exists and only existing examples', () => {
    for (const [module, notes] of Object.entries(content.notes)) {
      const names = new Set((content.api[module] ?? []).map((symbol) => symbol.name));
      for (const [name, note] of Object.entries(notes)) {
        expect(names.has(name), `${module}.${name}`).toBe(true);
        if (note.example !== undefined)
          expect(content.snippets[note.example], `${module}.${name}`).toBeDefined();
      }
    }
  });

  it('has one API article for each public module', () => {
    const modules = articles
      .flatMap((article) => (article.module === undefined ? [] : [article.module]))
      .sort();
    expect(modules).toEqual(['core', 'designer', 'pdf', 'render', 'root', 'server']);
  });
});

describe('feature coverage', () => {
  const components = readFileSync(
    join(root, 'docs', 'center', 'ui-architecture', 'ui-components.md'),
    'utf8',
  );

  it('documents every toolbox component with a guide', () => {
    const guides: Record<string, string> = {
      text: 'guide-text',
      image: 'guide-image',
      shape: 'guide-shape',
      divider: 'guide-divider',
      barcode: 'guide-barcode',
      qr: 'guide-qr',
      pageNumber: 'guide-page-number',
      fixed: 'guide-fixed-region',
      grid: 'guide-grid',
      row: 'guide-stack-row',
      stack: 'guide-stack-row',
      section: 'guide-section',
      repeater: 'guide-repeater',
      table: 'guide-table-create',
    };
    for (const type of Object.keys(DEFAULT_NODE_FACTORIES)) {
      expect(guides[type], type).toBeDefined();
      expect(content.articles[guides[type] ?? ''], type).toBeDefined();
    }
  });

  it('names every node type and every inspector setting of the toolbox components', () => {
    for (const type of NODE_TYPES) {
      if (type === 'component' || type === 'slot') continue;
      const heading =
        type === 'pageNumber'
          ? 'Page number'
          : type === 'qr'
            ? 'QR code'
            : type === 'fixed'
              ? 'Fixed region'
              : type === 'fieldList'
                ? 'Field list'
                : type.charAt(0).toUpperCase() + type.slice(1);
      expect(components.includes(`### ${heading}`), type).toBe(true);
      for (const field of nodeFields(type)) {
        if (field.key === 'width' || field.key === 'height') continue;
        expect(
          components.includes(`\`${field.key}\``) ||
            components.includes(`| ${field.key} |`) ||
            components.includes(`\`${field.key}\``),
          `${type}.${field.key}`,
        ).toBe(true);
      }
    }
  });

  it('documents the toolbox categories and the right-panel tabs', () => {
    const toolbox = readFileSync(
      join(root, 'docs', 'center', 'ui-architecture', 'ui-toolbox.md'),
      'utf8',
    );
    for (const name of ['Content', 'Layout', 'Data']) expect(toolbox.includes(name)).toBe(true);
    for (const tab of [
      'ui-inspector',
      'ui-data-panel',
      'ui-library-panel',
      'ui-json-panel',
      'ui-problems-panel',
    ]) {
      expect(content.articles[tab]).toBeDefined();
    }
  });

  it('documents the default resource limits correctly', () => {
    const performance = readFileSync(
      join(root, 'docs', 'center', 'developer', 'adv-performance.md'),
      'utf8',
    );
    for (const key of [
      'maxTemplateNodes',
      'maxRepeaterRows',
      'maxExpressionDepth',
      'maxCompositeDepth',
    ] as const) {
      expect(performance.includes(DEFAULT_LIMITS[key].toLocaleString('en-US')), key).toBe(true);
    }
  });

  it('keeps the documented expression functions in sync with the engine', () => {
    const guide = readFileSync(
      join(root, 'docs', 'center', 'user-guide', 'guide-expressions.md'),
      'utf8',
    );
    for (const name of [
      'add',
      'sub',
      'mul',
      'div',
      'mod',
      'round',
      'abs',
      'number',
      'eq',
      'ne',
      'gt',
      'gte',
      'lt',
      'lte',
      'and',
      'or',
      'not',
      'if',
      'coalesce',
      'exists',
      'isEmpty',
      'contains',
      'in',
      'concat',
      'upper',
      'lower',
      'trim',
      'length',
      'substr',
      'sum',
      'avg',
      'count',
      'min',
      'max',
      'format',
    ]) {
      expect(guide.includes(`\`${name}\``), name).toBe(true);
    }
  });
});

describe('annotated template', () => {
  it('is valid, compiles without errors and fits its sample data', () => {
    const body = readFileSync(
      join(root, 'docs', 'center', 'developer', 'ref-annotated.md'),
      'utf8',
    );
    const blocks = [...body.matchAll(/```json title="([^"]+)"\n([\s\S]*?)\n```/g)];
    const template: unknown = JSON.parse(
      blocks.find((block) => block[1] === 'invoice.template.json')?.[2] ?? 'null',
    );
    const data: unknown = JSON.parse(
      blocks.find((block) => block[1] === 'invoice.data.json')?.[2] ?? 'null',
    );
    expect(validateTemplate(template).valid).toBe(true);
    const result = compile({ template, data });
    expect(result.diagnostics.filter((item) => item.severity === 'error')).toEqual([]);
    expect(JSON.stringify(result.tree)).toContain('Payment overdue');
  });
});

describe('markdown parser', () => {
  it('parses headings, paragraphs, lists, tables, code, callouts and steps', () => {
    const doc = parseMarkdown(
      [
        '# Title',
        '',
        'Intro with `code`, **bold**, *italic* and a [link](article:x).',
        '',
        '## Section',
        '',
        '- one',
        '- two',
        '  - nested',
        '',
        '| A | B |',
        '| --- | ---: |',
        '| 1 | 2 |',
        '',
        '```ts title="a.ts"',
        'const a = 1;',
        '```',
        '',
        ':::warning',
        'Careful',
        ':::',
        '',
        ':::steps',
        '1. First',
        '2. Second',
        ':::',
      ].join('\n'),
    );
    expect(doc.title).toBe('Title');
    const kinds = doc.blocks.map((block) => block.t);
    expect(kinds).toEqual(['p', 'h', 'list', 'table', 'code', 'callout', 'steps']);
    const table = doc.blocks.find((block) => block.t === 'table');
    expect(table?.t === 'table' && table.align[1]).toBe('right');
    const code = doc.blocks.find((block) => block.t === 'code');
    expect(code?.t === 'code' && code.title).toBe('a.ts');
  });

  it('keeps unique heading anchors and extracts plain text', () => {
    const doc = parseMarkdown('## Same\n\ntext\n\n## Same\n\nmore');
    const ids = doc.blocks.flatMap((block) => (block.t === 'h' ? [block.id] : []));
    expect(ids).toEqual(['same', 'same-2']);
    expect(blockText(doc.blocks[1] ?? { t: 'hr' })).toBe('text');
  });

  it('does not treat inline underscores inside words as emphasis and supports escapes', () => {
    const doc = parseMarkdown('snake_case_name and \\*literal\\*');
    const first = doc.blocks[0];
    expect(first !== undefined && first.t === 'p' && blockText(first)).toBe(
      'snake_case_name and *literal*',
    );
  });
});

describe('routing and search', () => {
  it('resolves the default, section and article routes and rejects unknown ones', () => {
    expect(resolveRoute(content, '/docs', '')?.section.id).toBe('ui-architecture');
    expect(resolveRoute(content, '/docs/user-guide', '')?.article?.section).toBe('user-guide');
    expect(resolveRoute(content, '/docs/developer/api-core', '#sym-compile')?.article?.id).toBe(
      'api-core',
    );
    expect(resolveRoute(content, '/docs/developer/ui-toolbox', '')).toBeUndefined();
    expect(resolveRoute(content, '/docs/nope', '')).toBeUndefined();
    expect(resolveRoute(content, '/other', '')).toBeUndefined();
  });

  const index = buildIndex(content);

  it('finds components, API names and topics', () => {
    expect(search(index, 'barcode')[0]?.articleId).toMatch(/barcode|components/);
    const api = search(index, 'createEditor');
    expect(api[0]?.articleId).toBe('api-designer');
    expect(api[0]?.anchor).toBe('sym-createEditor');
    expect(search(index, 'fit width').some((hit) => hit.articleId === 'ui-zoom')).toBe(true);
    expect(search(index, 'missing data policy').length).toBeGreaterThan(0);
  });

  it('returns nothing for an empty or unmatched query and highlights a snippet', () => {
    expect(search(index, '   ')).toEqual([]);
    expect(search(index, 'zzzzqqqq')).toEqual([]);
    const hit = search(index, 'rotate')[0];
    expect(hit?.snippet.toLowerCase()).toContain('rotate');
  });

  it('ranks title matches above body matches', () => {
    const hits = search(index, 'rulers');
    expect(hits[0]?.articleId).toBe('ui-rulers');
  });
});
