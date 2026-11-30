import { posix } from 'node:path';

export type ModuleName = 'core' | 'render' | 'designer' | 'pdf' | 'server' | 'root';

export const ALLOWED_MODULE_DEPS: Readonly<Record<ModuleName, readonly ModuleName[]>> = {
  core: [],
  render: ['core'],
  designer: ['core', 'render', 'pdf'],
  pdf: ['core'],
  server: ['core', 'render', 'pdf'],
  root: ['core', 'render'],
};

const MODULE_DIRS = ['core', 'render', 'designer', 'pdf', 'server'] as const;
const ALL_MODULE_NAMES: readonly ModuleName[] = [...MODULE_DIRS, 'root'];

const BROWSER_SAFE_FORBIDDEN: readonly RegExp[] = [
  /^react(\/|$)/,
  /^react-dom(\/|$)/,
  /^playwright(-core)?(\/|$)/,
  /^puppeteer/,
  /^node:/,
  /^(fs|path|child_process|http|https|net|os|crypto|stream|url|worker_threads)$/,
];

const NO_REACT: readonly RegExp[] = [/^react(\/|$)/, /^react-dom(\/|$)/];
const NO_SERVER_ONLY: readonly RegExp[] = [
  /^playwright(-core)?(\/|$)/,
  /^puppeteer/,
  /^node:/,
  /^(fs|path|child_process|http|https|net|os|crypto|stream|url|worker_threads)$/,
];

export const FORBIDDEN_EXTERNAL: Readonly<Record<ModuleName, readonly RegExp[]>> = {
  core: BROWSER_SAFE_FORBIDDEN,
  render: BROWSER_SAFE_FORBIDDEN,
  pdf: BROWSER_SAFE_FORBIDDEN,
  root: BROWSER_SAFE_FORBIDDEN,
  designer: NO_SERVER_ONLY,
  server: NO_REACT,
};

const FORBIDDEN_SOURCE: readonly { readonly name: string; readonly pattern: RegExp }[] = [
  { name: 'eval', pattern: /\beval\s*\(/ },
  { name: 'new Function', pattern: /\bnew\s+Function\s*\(/ },
  { name: 'dangerouslySetInnerHTML', pattern: /dangerouslySetInnerHTML/ },
  { name: 'innerHTML assignment', pattern: /\.innerHTML\s*=/ },
  { name: 'document.write', pattern: /document\.write\s*\(/ },
];

const IMPORT_PATTERN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g;

export interface SourceFile {
  readonly path: string;
  readonly content: string;
}

export function extractImports(content: string): string[] {
  return [...content.matchAll(IMPORT_PATTERN)].map((m) => m[1] ?? '').filter((s) => s.length > 0);
}

export function moduleOf(path: string): ModuleName | undefined {
  const m = /^src\/([^/]+)\//.exec(path);
  if (m?.[1] !== undefined) {
    return MODULE_DIRS.find((d) => d === m[1]);
  }
  return /^src\/[^/]+\.ts$/.test(path) ? 'root' : undefined;
}

function isTestFile(path: string): boolean {
  return /\.(test|bench|fixture)\.tsx?$/.test(path);
}

export function checkBoundaries(files: readonly SourceFile[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    const self = moduleOf(file.path);
    if (self === undefined) continue;
    const allowed = ALLOWED_MODULE_DEPS[self];
    for (const spec of extractImports(file.content)) {
      if (spec === 'docstudio' || spec.startsWith('docstudio/')) {
        problems.push(`${file.path}: modules must import each other relatively, not "${spec}"`);
        continue;
      }
      if (spec.startsWith('.')) {
        const resolved = posix.normalize(posix.join(posix.dirname(file.path), spec));
        const targetDir = /^src\/([^/]+)(\/|$)/.exec(resolved)?.[1];
        const other = MODULE_DIRS.find((d) => d === targetDir);
        if (other !== undefined && other !== self) {
          if (!allowed.includes(other)) {
            problems.push(`${file.path}: module "${self}" must not import module "${other}"`);
          } else if (!/^src\/[^/]+\/index(\.[jt]s)?$/.test(resolved)) {
            problems.push(
              `${file.path}: import "${spec}" must target the "${other}" index, not internals`,
            );
          }
        }
        continue;
      }
      if (!isTestFile(file.path) && FORBIDDEN_EXTERNAL[self].some((p) => p.test(spec))) {
        problems.push(`${file.path}: module "${self}" must not import "${spec}"`);
      }
    }
    if (!isTestFile(file.path)) {
      for (const { name, pattern } of FORBIDDEN_SOURCE) {
        if (pattern.test(file.content)) problems.push(`${file.path}: forbidden construct ${name}`);
      }
    }
  }
  return problems;
}

export function findModuleCycles(
  table: Readonly<Record<ModuleName, readonly ModuleName[]>> = ALLOWED_MODULE_DEPS,
): string[] {
  const problems: string[] = [];
  const done = new Set<ModuleName>();
  const visiting = new Set<ModuleName>();
  const visit = (node: ModuleName, trail: ModuleName[]): void => {
    if (done.has(node)) return;
    if (visiting.has(node)) {
      problems.push(`module cycle: ${[...trail, node].join(' -> ')}`);
      return;
    }
    visiting.add(node);
    for (const next of table[node]) visit(next, [...trail, node]);
    visiting.delete(node);
    done.add(node);
  };
  for (const name of ALL_MODULE_NAMES) visit(name, []);
  return problems;
}
