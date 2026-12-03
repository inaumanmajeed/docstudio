export const ALLOWED_TOP_LEVEL = new Set([
  '.claude',
  '.editorconfig',
  '.github',
  '.githooks',
  '.gitignore',
  '.dockerignore',
  '.nvmrc',
  '.prettierignore',
  '.prettierrc.json',
  'CLAUDE.md',
  'LICENSE',
  'README.md',
  'docs',
  'eslint.config.js',
  'examples',
  'package.json',
  'src',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'scripts',
  'tests',
  'website',
  'tsconfig.base.json',
  'tsconfig.build.json',
  'tsconfig.core.json',
  'tsconfig.json',
  'validation',
  'vitest.config.ts',
]);

export const REQUIRED_PATHS = [
  'README.md',
  'CLAUDE.md',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'src/index.ts',
  'src/core/index.ts',
  'src/render/index.ts',
  'src/designer/index.ts',
  'src/pdf/index.ts',
  'src/server/index.ts',
  'tsconfig.build.json',
  'tsconfig.core.json',
  'scripts/package-check.ts',
  'examples/playground/package.json',
  'docs/roadmap/phases.md',
  'docs/architecture/packaging.md',
];

export function validateStructure(files: readonly string[]): string[] {
  const problems: string[] = [];
  const present = new Set(files);
  for (const required of REQUIRED_PATHS) {
    if (!present.has(required)) problems.push(`missing required file: ${required}`);
  }
  const topLevel = new Set(files.map((f) => f.split('/')[0] ?? f));
  for (const entry of topLevel) {
    if (!ALLOWED_TOP_LEVEL.has(entry)) problems.push(`unexpected top-level entry: ${entry}`);
  }
  return problems;
}
