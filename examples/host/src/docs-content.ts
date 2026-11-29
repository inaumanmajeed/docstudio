import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type {
  Article,
  ApiNote,
  ApiSymbol,
  DocsContent,
  GroupMeta,
  SectionId,
  SectionMeta,
} from './docs/types.js';

const root = join(import.meta.dirname, '..', '..', '..');
const CENTER = join(root, 'docs', 'center');
const SNIPPETS = join(root, 'examples', 'docs', 'src');

interface ManifestArticle {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly keywords?: readonly string[];
  readonly source?: string;
  readonly module?: string;
}

interface ManifestGroup {
  readonly id: string;
  readonly title: string;
  readonly articles: readonly ManifestArticle[];
}

interface ManifestSection {
  readonly id: SectionId;
  readonly title: string;
  readonly summary: string;
  readonly groups: readonly ManifestGroup[];
}

interface Manifest {
  readonly sections: readonly ManifestSection[];
}

interface NotesFile {
  readonly defaults: Readonly<Record<string, string>>;
  readonly modules: Readonly<Record<string, Readonly<Record<string, ApiNote>>>>;
}

const MODULE_NAMES: Readonly<Record<string, string>> = {
  core: 'docstudio/core',
  render: 'docstudio/render',
  designer: 'docstudio/designer',
  pdf: 'docstudio/pdf',
  server: 'docstudio/server',
};

function readJson(path: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return parsed;
}

function rewriteImports(code: string): string {
  return code.replace(
    /from '\.\.\/\.\.\/\.\.\/src\/(core|render|designer|pdf|server)\/index\.js'/g,
    (_match, name: string) => `from '${MODULE_NAMES[name] ?? name}'`,
  );
}

export function loadSnippets(): Record<string, string> {
  const snippets: Record<string, string> = {};
  for (const file of readdirSync(SNIPPETS)) {
    if (!/\.tsx?$/.test(file)) continue;
    snippets[basename(file).replace(/\.tsx?$/, '')] = rewriteImports(
      readFileSync(join(SNIPPETS, file), 'utf8'),
    ).trimEnd();
  }
  return snippets;
}

export function includeSnippets(body: string, snippets: Readonly<Record<string, string>>): string {
  return body.replace(/```(\w+) file=([\w-]+)\n```/g, (_match, language: string, name: string) => {
    const code = snippets[name];
    if (code === undefined) throw new Error(`unknown snippet ${name}`);
    return `\`\`\`${language} title="${name}.ts"\n${code}\n\`\`\``;
  });
}

function isManifest(value: unknown): value is Manifest {
  return (
    typeof value === 'object' && value !== null && Array.isArray(Reflect.get(value, 'sections'))
  );
}

function isNotes(value: unknown): value is NotesFile {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'modules') === 'object' &&
    typeof Reflect.get(value, 'defaults') === 'object'
  );
}

function isSymbol(value: unknown): value is ApiSymbol {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'name') === 'string' &&
    typeof Reflect.get(value, 'kind') === 'string' &&
    typeof Reflect.get(value, 'declaration') === 'string' &&
    Array.isArray(Reflect.get(value, 'signatures'))
  );
}

function parseApi(value: unknown): Record<string, readonly ApiSymbol[]> {
  if (typeof value !== 'object' || value === null) throw new Error('invalid api data');
  const result: Record<string, readonly ApiSymbol[]> = {};
  for (const [name, list] of Object.entries(value)) {
    if (!Array.isArray(list)) throw new Error('invalid api data');
    result[name] = list.filter(isSymbol);
  }
  return result;
}

export function loadContent(): DocsContent {
  const manifest = readJson(join(CENTER, 'manifest.json'));
  if (!isManifest(manifest)) throw new Error('invalid manifest');
  const notes = readJson(join(CENTER, 'api-notes.json'));
  if (!isNotes(notes)) throw new Error('invalid api notes');
  const api = parseApi(readJson(join(CENTER, 'api.generated.json')));
  const snippets = loadSnippets();
  const articles: Record<string, Article> = {};
  const fileToArticle: Record<string, string> = {};
  const sections: SectionMeta[] = manifest.sections.map((section) => {
    const groups: GroupMeta[] = section.groups.map((group) => {
      for (const item of group.articles) {
        const body =
          item.source === undefined
            ? ''
            : includeSnippets(readFileSync(join(root, item.source), 'utf8'), snippets);
        articles[item.id] = {
          id: item.id,
          title: item.title,
          summary: item.summary,
          keywords: item.keywords ?? [],
          section: section.id,
          group: group.id,
          kind: item.module === undefined ? 'markdown' : 'api',
          ...(item.module === undefined ? {} : { module: item.module }),
          ...(item.source === undefined ? {} : { source: item.source }),
          body,
        };
        if (item.source !== undefined) fileToArticle[basename(item.source)] = item.id;
      }
      return { id: group.id, title: group.title, articles: group.articles.map((item) => item.id) };
    });
    return { id: section.id, title: section.title, summary: section.summary, groups };
  });
  return {
    sections,
    articles,
    api,
    notes: notes.modules,
    defaults: notes.defaults,
    snippets,
    fileToArticle,
  };
}
