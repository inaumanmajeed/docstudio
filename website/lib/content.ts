import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFrontmatter } from './markdown';
import { SITE } from './site';

const CONTENT = join(process.cwd(), 'content');

export interface Doc {
  readonly slug: string;
  readonly url: string;
  readonly title: string;
  readonly description: string;
  readonly section: string;
  readonly group: string;
  readonly body: string;
  readonly updated: string | undefined;
  readonly origin: 'authored' | 'center' | 'api';
}

export interface NavLink {
  readonly title: string;
  readonly url: string;
}

export interface NavGroup {
  readonly title: string;
  readonly links: readonly NavLink[];
}

export interface NavSection {
  readonly id: string;
  readonly title: string;
  readonly groups: readonly NavGroup[];
}

interface CenterArticle {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly body: string;
}

interface CenterGroup {
  readonly id: string;
  readonly title: string;
  readonly articles: readonly CenterArticle[];
}

interface CenterSection {
  readonly id: string;
  readonly title: string;
  readonly groups: readonly CenterGroup[];
}

interface ApiSymbol {
  readonly name: string;
  readonly kind: string;
  readonly declaration: string;
  readonly signatures: readonly { readonly text: string }[];
  readonly purpose: string | undefined;
  readonly errors: string | undefined;
  readonly example: string | undefined;
}

interface ApiModule {
  readonly specifier: string;
  readonly errors: string | undefined;
  readonly symbols: readonly ApiSymbol[];
}

function readJson(path: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export interface Entry {
  readonly slug: string;
  readonly data: Readonly<Record<string, string>>;
  readonly body: string;
}

function walk(directory: string, prefix: string): Entry[] {
  const entries: Entry[] = [];
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    if (item.isDirectory()) {
      entries.push(...walk(join(directory, item.name), `${prefix}${item.name}/`));
    } else if (item.name.endsWith('.md')) {
      const parsed = parseFrontmatter(readFileSync(join(directory, item.name), 'utf8'));
      entries.push({
        slug: `${prefix}${item.name.replace(/\.md$/, '')}`,
        data: parsed.data,
        body: parsed.body,
      });
    }
  }
  return entries.sort((a, b) => a.slug.localeCompare(b.slug));
}

export function loadCollection(name: string): readonly Entry[] {
  return walk(join(CONTENT, name), '');
}

export const AUTHORED_SECTIONS: readonly {
  readonly id: string;
  readonly title: string;
  readonly folder: string;
  readonly order: readonly string[];
}[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    folder: 'getting-started',
    order: [
      'introduction',
      'installation',
      'requirements',
      'quick-start',
      'first-template',
      'rendering-a-document',
      'browser-printing',
      'designer-setup',
    ],
  },
  {
    id: 'concepts',
    title: 'Core concepts',
    folder: 'concepts',
    order: [
      'templates',
      'components',
      'json-data',
      'data-binding',
      'layouts',
      'tables',
      'pagination',
      'rtl',
      'rendering',
      'diagnostics',
    ],
  },
  {
    id: 'guides',
    title: 'Guides',
    folder: 'guides',
    order: [
      'react',
      'nextjs',
      'dynamic-api-data',
      'building-invoices',
      'building-reports',
      'browser-printing',
      'server-side-pdf',
      'arabic-and-urdu',
      'template-reuse',
    ],
  },
  { id: 'api', title: 'API reference', folder: 'api', order: ['overview', 'typescript'] },
  { id: 'migration', title: 'Migration', folder: 'migration', order: ['upgrading-0-1-to-0-2'] },
  {
    id: 'resources',
    title: 'Resources',
    folder: 'resources',
    order: [
      'changelog',
      'roadmap',
      'troubleshooting',
      'faq',
      'known-limitations',
      'license',
      'contributing',
    ],
  },
];

const API_ORDER = ['root', 'core', 'render', 'designer', 'pdf', 'server'];
const CENTER_PREFIX: Readonly<Record<string, string>> = {
  'ui-architecture': 'designer-ui',
  'user-guide': 'designer-guide',
  developer: 'developer',
};
const CENTER_TITLES: Readonly<Record<string, string>> = {
  'ui-architecture': 'Designer interface',
  'user-guide': 'Designer user guide',
  developer: 'Developer reference',
};

function isApiSymbol(value: unknown): value is ApiSymbol {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    typeof value.kind === 'string' &&
    typeof value.declaration === 'string' &&
    Array.isArray(value.signatures)
  );
}

function loadApi(): Record<string, ApiModule> {
  const raw = readJson(join(CONTENT, 'generated', 'api.json'));
  const result: Record<string, ApiModule> = {};
  if (!isRecord(raw)) return result;
  for (const [name, value] of Object.entries(raw)) {
    if (!isRecord(value) || !Array.isArray(value.symbols)) continue;
    const symbols: ApiSymbol[] = value.symbols.filter(isApiSymbol).map((symbol) => ({
      name: symbol.name,
      kind: symbol.kind,
      declaration: symbol.declaration,
      signatures: symbol.signatures,
      purpose: str(symbol.purpose),
      errors: str(symbol.errors),
      example: str(symbol.example),
    }));
    result[name] = { specifier: str(value.specifier) ?? name, errors: str(value.errors), symbols };
  }
  return result;
}

function fence(code: string): string {
  return `\`\`\`ts\n${code}\n\`\`\``;
}

const KIND_TITLES: Readonly<Record<string, string>> = {
  function: 'Functions',
  class: 'Classes',
  const: 'Constants',
  interface: 'Interfaces',
  type: 'Types',
};

function apiBody(module: ApiModule): string {
  const parts: string[] = [`Import from \`${module.specifier}\`.`];
  if (module.errors !== undefined) parts.push(module.errors);
  for (const kind of ['function', 'class', 'const', 'type', 'interface']) {
    const symbols = module.symbols.filter((symbol) => symbol.kind === kind);
    if (symbols.length === 0) continue;
    parts.push(`## ${KIND_TITLES[kind] ?? kind}`);
    for (const symbol of symbols) {
      parts.push(`### ${symbol.name}`);
      if (symbol.purpose !== undefined) parts.push(symbol.purpose);
      const signatures = symbol.signatures.map((item) => item.text);
      parts.push(fence(signatures.length > 0 ? signatures.join('\n') : symbol.declaration));
      if (symbol.errors !== undefined) parts.push(`**Errors.** ${symbol.errors}`);
      if (symbol.example !== undefined) parts.push(fence(symbol.example));
    }
  }
  return parts.join('\n\n');
}

function isCenterArticle(value: unknown): value is CenterArticle {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.summary === 'string' &&
    typeof value.body === 'string'
  );
}

function loadCenter(): CenterSection[] {
  const raw = readJson(join(CONTENT, 'generated', 'center.json'));
  if (!isRecord(raw) || !Array.isArray(raw.sections)) return [];
  const sections: CenterSection[] = [];
  for (const section of raw.sections) {
    if (!isRecord(section) || !Array.isArray(section.groups)) continue;
    const groups: CenterGroup[] = [];
    for (const group of section.groups) {
      if (!isRecord(group) || !Array.isArray(group.articles)) continue;
      groups.push({
        id: str(group.id) ?? '',
        title: str(group.title) ?? '',
        articles: group.articles.filter(isCenterArticle),
      });
    }
    sections.push({ id: str(section.id) ?? '', title: str(section.title) ?? '', groups });
  }
  return sections;
}

interface Catalog {
  readonly docs: readonly Doc[];
  readonly nav: readonly NavSection[];
  readonly centerIds: ReadonlyMap<string, string>;
}

let catalog: Catalog | undefined;

function build(): Catalog {
  const docs: Doc[] = [];
  const nav: NavSection[] = [];
  const authored = loadCollection('docs');
  for (const section of AUTHORED_SECTIONS) {
    const links: NavLink[] = [];
    for (const name of section.order) {
      const slug = `${section.folder}/${name}`;
      const entry = authored.find((item) => item.slug === slug);
      if (entry === undefined) throw new Error(`missing doc ${slug}`);
      const title = entry.data.title;
      const description = entry.data.description;
      if (title === undefined || description === undefined) throw new Error(`front matter ${slug}`);
      docs.push({
        slug,
        url: `/docs/${slug}`,
        title,
        description,
        section: section.title,
        group: section.title,
        body: entry.body,
        updated: entry.data.updated,
        origin: 'authored',
      });
      links.push({ title, url: `/docs/${slug}` });
    }
    if (section.id === 'api') {
      const api = loadApi();
      for (const name of API_ORDER) {
        const module = api[name];
        if (module === undefined) continue;
        const slug = `api/${name}`;
        const title = module.specifier;
        docs.push({
          slug,
          url: `/docs/${slug}`,
          title: `${title} API reference`,
          description: `Every public export of ${title} in DocStudio ${SITE.version}: functions, constants, types and interfaces with signatures.`,
          section: section.title,
          group: section.title,
          body: apiBody(module),
          updated: undefined,
          origin: 'api',
        });
        links.push({ title, url: `/docs/${slug}` });
      }
    }
    nav.push({ id: section.id, title: section.title, groups: [{ title: section.title, links }] });
  }
  const centerIds = new Map<string, string>();
  for (const section of loadCenter()) {
    const prefix = CENTER_PREFIX[section.id];
    if (prefix === undefined) continue;
    const groups: NavGroup[] = [];
    for (const group of section.groups) {
      const links: NavLink[] = [];
      for (const article of group.articles) {
        const slug = `${prefix}/${article.id}`;
        centerIds.set(article.id, `/docs/${slug}`);
        const sectionTitle = CENTER_TITLES[section.id] ?? section.title;
        const taken = docs.some((doc) => doc.title === article.title);
        const summary = article.summary.endsWith('.') ? article.summary : `${article.summary}.`;
        const title = taken ? `${article.title} (${sectionTitle.toLowerCase()})` : article.title;
        docs.push({
          slug,
          url: `/docs/${slug}`,
          title,
          description:
            summary.length >= 80
              ? summary
              : `${summary} ${group.title} in the DocStudio ${sectionTitle.toLowerCase()}.`,
          section: CENTER_TITLES[section.id] ?? section.title,
          group: group.title,
          body: article.body,
          updated: undefined,
          origin: 'center',
        });
        links.push({ title, url: `/docs/${slug}` });
      }
      groups.push({ title: group.title, links });
    }
    nav.push({ id: section.id, title: CENTER_TITLES[section.id] ?? section.title, groups });
  }
  return { docs, nav, centerIds };
}

function catalogOf(): Catalog {
  catalog ??= build();
  return catalog;
}

export function getAllDocs(): readonly Doc[] {
  return catalogOf().docs;
}

export function getNav(): readonly NavSection[] {
  return catalogOf().nav;
}

export function getDoc(slug: readonly string[]): Doc | undefined {
  const joined = slug.join('/');
  return catalogOf().docs.find((doc) => doc.slug === joined);
}

export function resolveArticle(id: string): string | undefined {
  return catalogOf().centerIds.get(id);
}

export function docNeighbours(doc: Doc): { prev: Doc | undefined; next: Doc | undefined } {
  const flat = getNav().flatMap((section) =>
    section.groups.flatMap((group) => group.links.map((link) => link.url)),
  );
  const index = flat.indexOf(doc.url);
  const all = getAllDocs();
  const prevUrl = index > 0 ? flat[index - 1] : undefined;
  const nextUrl = index >= 0 ? flat[index + 1] : undefined;
  return {
    prev: all.find((item) => item.url === prevUrl),
    next: all.find((item) => item.url === nextUrl),
  };
}

export interface Article {
  readonly slug: string;
  readonly url: string;
  readonly title: string;
  readonly description: string;
  readonly updated: string;
  readonly category: string;
  readonly feature: string;
  readonly body: string;
}

export function getArticles(): readonly Article[] {
  return loadCollection('articles').map((entry) => {
    const data = entry.data;
    const title = data.title;
    const description = data.description;
    const updated = data.updated;
    if (title === undefined || description === undefined || updated === undefined) {
      throw new Error(`front matter ${entry.slug}`);
    }
    return {
      slug: entry.slug,
      url: `/articles/${entry.slug}`,
      title,
      description,
      updated,
      category: data.category ?? 'Guide',
      feature: data.feature ?? '/features',
      body: entry.body,
    };
  });
}

export interface Feature {
  readonly slug: string;
  readonly url: string;
  readonly title: string;
  readonly description: string;
  readonly summary: string;
  readonly updated: string;
  readonly image: string | undefined;
  readonly imageAlt: string | undefined;
  readonly related: readonly string[];
  readonly body: string;
}

export function getFeatures(): readonly Feature[] {
  const order = ['visual-designer', 'dynamic-data-binding', 'pdf-generation', 'tables', 'rtl'];
  return loadCollection('features')
    .map((entry) => {
      const data = entry.data;
      const title = data.title;
      const description = data.description;
      if (title === undefined || description === undefined)
        throw new Error(`front matter ${entry.slug}`);
      return {
        slug: entry.slug,
        url: `/features/${entry.slug}`,
        title,
        description,
        summary: data.summary ?? description,
        updated: data.updated ?? '',
        image: data.image,
        imageAlt: data.imageAlt,
        related: (data.related ?? '')
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item !== ''),
        body: entry.body,
      };
    })
    .sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
}
