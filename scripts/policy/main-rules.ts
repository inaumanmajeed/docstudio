const ALLOWED_ROOT_FILES: readonly string[] = [
  'package.json',
  'README.md',
  'LICENSE',
  'LICENSE.md',
];

const BUILD_FILE = /^dist\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:js|d\.ts)$/;

export function validateMainContents(files: readonly string[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    if (ALLOWED_ROOT_FILES.includes(file)) continue;
    if (BUILD_FILE.test(file) && !file.includes('.test.')) continue;
    problems.push(`main must contain only the published build, found: ${file}`);
  }
  if (files.length > 0 && !files.includes('README.md')) {
    problems.push('main must contain README.md');
  }
  return problems;
}
