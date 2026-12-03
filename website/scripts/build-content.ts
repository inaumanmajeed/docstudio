import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import sharp from 'sharp';

const websiteRoot = join(import.meta.dirname, '..');
const repoRoot = join(websiteRoot, '..');
const center = join(repoRoot, 'docs', 'center');
const snippetsDirectory = join(repoRoot, 'examples', 'docs', 'src');
const generated = join(websiteRoot, 'content', 'generated');

const STALE =
  /example host|pnpm|not released yet|handoff|docs\/(development|roadmap|reference|release)|dockerfile|Medical Report Studio/i;

const MODULE_NAMES: Readonly<Record<string, string>> = {
  core: 'docstudio/core',
  render: 'docstudio/render',
  designer: 'docstudio/designer',
  pdf: 'docstudio/pdf',
  server: 'docstudio/server',
  root: 'docstudio',
};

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
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly groups: readonly ManifestGroup[];
}

function readJson(path: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rewriteImports(code: string): string {
  return code
    .replace(
      /from '\.\.\/\.\.\/\.\.\/src\/(core|render|designer|pdf|server)\/index\.js'/g,
      (_match, name: string) => `from '${MODULE_NAMES[name] ?? name}'`,
    )
    .replace(/from '\.\.\/\.\.\/\.\.\/src\/index\.js'/g, "from 'docstudio'");
}

function loadSnippets(): Record<string, string> {
  const snippets: Record<string, string> = {};
  for (const file of readdirSync(snippetsDirectory)) {
    if (!/\.tsx?$/.test(file)) continue;
    snippets[basename(file).replace(/\.tsx?$/, '')] = rewriteImports(
      readFileSync(join(snippetsDirectory, file), 'utf8'),
    ).trimEnd();
  }
  return snippets;
}

function includeSnippets(body: string, snippets: Readonly<Record<string, string>>): string {
  return body.replace(/```(\w+) file=([\w-]+)\n```/g, (_match, language: string, name: string) => {
    const code = snippets[name];
    if (code === undefined) throw new Error(`unknown snippet ${name}`);
    return `\`\`\`${language} title="${name}.ts"\n${code}\n\`\`\``;
  });
}

function isManifestSection(value: unknown): value is ManifestSection {
  return isRecord(value) && typeof value.id === 'string' && Array.isArray(value.groups);
}

function buildCenter(snippets: Readonly<Record<string, string>>): void {
  const manifest = readJson(join(center, 'manifest.json'));
  if (!isRecord(manifest) || !Array.isArray(manifest.sections)) throw new Error('bad manifest');
  const sections = manifest.sections.filter(isManifestSection);
  const skipped: string[] = [];
  const output = sections.map((section) => ({
    id: section.id,
    title: section.title,
    summary: section.summary,
    groups: section.groups
      .map((group) => ({
        id: group.id,
        title: group.title,
        articles: group.articles.flatMap((article) => {
          if (article.source === undefined) return [];
          const body = includeSnippets(
            readFileSync(join(repoRoot, article.source), 'utf8'),
            snippets,
          ).replace(/^#\s+[^\n]*\n+/, '');
          if (STALE.test(body)) {
            skipped.push(article.id);
            return [];
          }
          return [
            {
              id: article.id,
              title: article.title,
              summary: article.summary,
              keywords: article.keywords ?? [],
              body,
            },
          ];
        }),
      }))
      .filter((group) => group.articles.length > 0),
  }));
  writeFileSync(
    join(generated, 'center.json'),
    `${JSON.stringify({ sections: output, skipped }, null, 1)}\n`,
  );
  const kept = output.reduce(
    (total, section) =>
      total + section.groups.reduce((sum, group) => sum + group.articles.length, 0),
    0,
  );
  console.log(`center: ${String(kept)} articles kept, ${String(skipped.length)} skipped`);
}

function buildApi(snippets: Readonly<Record<string, string>>): void {
  const api = readJson(join(center, 'api.generated.json'));
  const notes = readJson(join(center, 'api-notes.json'));
  if (!isRecord(api) || !isRecord(notes) || !isRecord(notes.modules) || !isRecord(notes.defaults)) {
    throw new Error('bad api data');
  }
  const modules: Record<string, unknown> = {};
  for (const [name, list] of Object.entries(api)) {
    if (!Array.isArray(list)) continue;
    const moduleNotes = notes.modules[name];
    const symbols: unknown[] = list.map((symbol: unknown) => {
      if (!isRecord(symbol) || typeof symbol.name !== 'string') throw new Error('bad symbol');
      const note = isRecord(moduleNotes) ? moduleNotes[symbol.name] : undefined;
      const noteRecord = isRecord(note) ? note : {};
      const example =
        typeof noteRecord.example === 'string' ? snippets[noteRecord.example] : undefined;
      return {
        name: symbol.name,
        kind: symbol.kind,
        declaration: symbol.declaration,
        signatures: symbol.signatures,
        purpose: noteRecord.purpose,
        errors: noteRecord.errors,
        example,
      };
    });
    modules[name] = {
      specifier: MODULE_NAMES[name] ?? name,
      errors: notes.defaults[name],
      symbols,
    };
  }
  writeFileSync(join(generated, 'api.json'), `${JSON.stringify(modules, null, 1)}\n`);
  console.log(`api: ${String(Object.keys(modules).length)} modules`);
}

async function convertAssets(): Promise<void> {
  const source = join(center, 'assets');
  const target = join(websiteRoot, 'public', 'docs-assets');
  mkdirSync(target, { recursive: true });
  for (const file of readdirSync(source)) {
    if (!file.endsWith('.png')) continue;
    await sharp(join(source, file))
      .webp({ quality: 85 })
      .toFile(join(target, file.replace(/\.png$/, '.webp')));
  }
  console.log('docs assets converted');
}

mkdirSync(generated, { recursive: true });
if (!existsSync(center)) {
  console.log('docs/center not found; using the committed generated content');
} else {
  const snippets = loadSnippets();
  buildCenter(snippets);
  buildApi(snippets);
  await convertAssets();
}
